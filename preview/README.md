# Visual preview (throwaway)

Three pages of direction D for approval: home, the QA Sentinel case study, contact.

```bash
node preview/serve.mjs
```

Then open http://localhost:4173. Opening the files directly does not work, because the hashing needs a server.

Not production code. The contact form sends nothing. Only QA Sentinel has a case study page. After changing a claim, run `node preview/bake.mjs`.
