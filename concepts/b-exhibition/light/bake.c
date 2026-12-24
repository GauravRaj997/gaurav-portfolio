// Diffuse path tracer for the exhibition's walls. Reads quads on stdin, writes one PPM per baked quad. Run through bake.mjs.
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <dispatch/dispatch.h>
typedef struct { double x, y, z; } V;
static V v(double x, double y, double z) { return (V){x, y, z}; }
static V add(V a, V b) { return v(a.x + b.x, a.y + b.y, a.z + b.z); }
static V sub(V a, V b) { return v(a.x - b.x, a.y - b.y, a.z - b.z); }
static V mul(V a, double s) { return v(a.x * s, a.y * s, a.z * s); }
static V had(V a, V b) { return v(a.x * b.x, a.y * b.y, a.z * b.z); }
static double dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static V cross(V a, V b) { return v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static V norm(V a) { return mul(a, 1 / sqrt(dot(a, a))); }
typedef struct { char id[48]; V o, u, v, n, col, em, paint; double area, uu, vv, da, db, dt; int bake, w, h, group, hasPaint; } Q;
static Q q[600]; static int nq, lights[100], nl;
static uint64_t next(uint64_t *s) { *s ^= *s << 13; *s ^= *s >> 7; *s ^= *s << 17; return *s; }
static double rnd(uint64_t *s) { return (next(s) >> 11) * (1.0 / 9007199254740992.0); }
static int hit(V o, V d, double tmax, double *tout, int state) {
  int best = -1;
  for (int i = 0; i < nq; i++) {
    double dn = dot(d, q[i].n); if (fabs(dn) < 1e-9) continue;
    double t = dot(sub(q[i].o, o), q[i].n) / dn; if (t < 1e-4 || t >= tmax) continue;
    V p = sub(add(o, mul(d, t)), q[i].o);
    double a = dot(p, q[i].u) / q[i].uu; if (a < 0 || a > 1) continue;
    double b = dot(p, q[i].v) / q[i].vv; if (b < 0 || b > 1) continue;
    if (q[i].db > 0 && a > q[i].da && a < q[i].db && b > q[i].dt) continue;
    tmax = t; best = i;
  }
  *tout = tmax; return best;
}
static V light(V p, V n, uint64_t *s, int state) { // next-event estimation, one random lamp
  int k = lights[(int)(rnd(s) * nl)];
  if (q[k].group >= state) return v(0, 0, 0);
  V x = add(q[k].o, add(mul(q[k].u, rnd(s)), mul(q[k].v, rnd(s)))), d = sub(x, p);
  double r2 = dot(d, d), r = sqrt(r2); d = mul(d, 1 / r);
  double c1 = dot(d, n), c2 = fabs(dot(d, q[k].n)), t;
  if (c1 <= 0) return v(0, 0, 0);
  if (hit(p, d, r - 1e-3, &t, state) >= 0) return v(0, 0, 0);
  return mul(q[k].em, c1 * c2 / r2 * q[k].area * nl / M_PI);
}
static V trace(V p, V n, uint64_t *s, int state) { // irradiance / pi, albedo of the first surface left out
  V sum = v(0, 0, 0), thr = v(1, 1, 1);
  for (int b = 0; b < 6; b++) {
    sum = add(sum, had(thr, light(p, n, s, state)));
    double a = 2 * M_PI * rnd(s), r2 = rnd(s), r = sqrt(r2);
    V t1 = norm(fabs(n.x) > .5 ? cross(n, v(0, 1, 0)) : cross(n, v(1, 0, 0))), t2 = cross(n, t1);
    V d = add(add(mul(t1, r * cos(a)), mul(t2, r * sin(a))), mul(n, sqrt(1 - r2)));
    double t; int k = hit(p, d, 1e9, &t, state); if (k < 0) break;
    if (q[k].em.x + q[k].em.y + q[k].em.z > 0) break; // lamps already counted
    thr = had(thr, q[k].col); p = add(p, mul(d, t)); n = dot(d, q[k].n) < 0 ? q[k].n : mul(q[k].n, -1); p = add(p, mul(n, 1e-4));
  }
  return sum;
}
static double srgb(double c) { c = c < 0 ? 0 : c > 1 ? 1 : c; return c <= .0031308 ? 12.92 * c : 1.055 * pow(c, 1 / 2.4) - .055; }
static double shoulder(double c) { return c < .8 ? c : .8 + .2 * (1 - exp(-(c - .8) / .2)); }
static void save(const char *dir, const char *id, V *e, int w, int h, V col, double ex) {
  char f[400]; snprintf(f, 400, "%s/%s.ppm", dir, id); FILE *o = fopen(f, "wb"); fprintf(o, "P6\n%d %d\n255\n", w, h);
  for (int i = 0; i < w * h; i++) {
    double lum = .3 * e[i].x + .5 * e[i].y + .2 * e[i].z; // keep part of the colour bleeding, not all of it, so paint stays its own colour
    double c[3] = {.1 + ex * (.6 * e[i].x + .4 * lum), .1 + ex * (.6 * e[i].y + .4 * lum), .1 + ex * (.6 * e[i].z + .4 * lum)}, a[3] = {col.x, col.y, col.z};
    double hot = fmax(0, (c[0] + c[1] + c[2]) / 3 - 1) * .04;
    for (int k = 0; k < 3; k++) { double x = shoulder(a[k] * (c[k] < 1 ? c[k] : 1 + (c[k] - 1) * .35) + hot); fputc((int)(srgb(x) * 255 + .5), o); }
  }
  fclose(o);
}
int main(int argc, char **argv) { // out-dir samples state(0 = all) prefix
  const char *dir = argv[1]; int spp = atoi(argv[2]), state = atoi(argv[3]) ? atoi(argv[3]) - 1 : 1000; double ex; 
  char line[1000];
  while (fgets(line, 1000, stdin)) { Q *p = &q[nq];
    int n = sscanf(line, "%47s %lf %lf %lf %lf %lf %lf %lf %lf %lf %lf %lf %lf %lf %lf %lf %lf %lf %lf %lf %lf %lf %d %d %d %d %d", p->id, &p->o.x, &p->o.y, &p->o.z, &p->u.x, &p->u.y, &p->u.z, &p->v.x, &p->v.y, &p->v.z,
      &p->col.x, &p->col.y, &p->col.z, &p->em.x, &p->em.y, &p->em.z, &p->paint.x, &p->paint.y, &p->paint.z, &p->da, &p->db, &p->dt, &p->hasPaint, &p->bake, &p->w, &p->h, &p->group);
    if (n != 27) { fprintf(stderr, "bad line %s", line); return 1; }
    V c = cross(p->u, p->v); p->area = sqrt(dot(c, c)); p->n = mul(c, 1 / p->area); p->uu = dot(p->u, p->u); p->vv = dot(p->v, p->v);
    if (p->em.x + p->em.y + p->em.z > 0) lights[nl++] = nq;
    nq++;
  }
  ex = atof(argv[4]); // > 0: wanted mean brightness, < 0: fixed exposure
  V **maps = calloc(nq, sizeof(V *)); double total = 0, area = 0;
  for (int i = 0; i < nq; i++) if (q[i].bake) {
    int w = q[i].w, h = q[i].h; V *e = calloc(w * h, sizeof(V)), *f = calloc(w * h, sizeof(V)); Q *p = &q[i];
    dispatch_apply(h, dispatch_get_global_queue(0, 0), ^(size_t y) {
      uint64_t s = 88172645463325252ull ^ ((uint64_t)(y + 1) * 0x9E3779B97F4A7C15ull) ^ ((uint64_t)(i + 1) << 32); for (int k = 0; k < 8; k++) next(&s);
      for (int x = 0; x < w; x++) { V sum = v(0, 0, 0);
        for (int k = 0; k < spp; k++) {
          double a = (x + rnd(&s)) / w, b = (y + rnd(&s)) / h;
          a = a < .004 ? .004 : a > .996 ? .996 : a; b = b < .004 ? .004 : b > .996 ? .996 : b;
          V pt = add(add(p->o, add(mul(p->u, a), mul(p->v, b))), mul(p->n, 2e-3)), r = trace(pt, p->n, &s, state);
          double m = fmax(r.x, fmax(r.y, r.z)); if (m > 30) r = mul(r, 30 / m); // fireflies
          sum = add(sum, r);
        }
        e[y * w + x] = mul(sum, 1.0 / spp);
      }
    });
    for (int pass = 0; pass < 2; pass++) { // small blur, clamped at the edges so corners stay dark
      for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) { V m = v(0, 0, 0); double ws = 0;
        for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) { int X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; double g = (dx ? 1 : 2) * (dy ? 1 : 2); m = add(m, mul(e[Y * w + X], g)); ws += g; }
        f[y * w + x] = mul(m, 1 / ws); }
      V *t = e; e = f; f = t;
    }
    maps[i] = e; free(f);
    for (int k = 0; k < w * h; k++) { total += (.3 * e[k].x + .5 * e[k].y + .2 * e[k].z) * p->area / (w * h); }
    area += p->area;
  }
  ex = ex < 0 ? -ex : ex / (total / area); printf("%f", ex);
  for (int i = 0; i < nq; i++) if (maps[i]) { Q *p = &q[i];
    save(dir, p->id, maps[i], p->w, p->h, p->col, ex);
    if (p->hasPaint) { char id[60]; snprintf(id, 60, "%s-paint", p->id); save(dir, id, maps[i], p->w, p->h, p->paint, ex); }
  }
}
