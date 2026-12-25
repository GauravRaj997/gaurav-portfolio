import { chrome } from './chrome';
import { clips } from './clips';
import { closing, footer } from './scenes/closing';
import { gateGard, medRead, winterArc } from './scenes/work';
import { run } from './setup';
import { stage } from './stage';

// In the order of the page: what sits above has to be measured first.
void run([stage, winterArc, gateGard, medRead, closing, footer, clips, ...chrome]);
