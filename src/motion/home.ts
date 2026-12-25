import { chrome } from './chrome';
import { clips } from './clips';
import { closing, footer } from './scenes/closing';
import { dial } from './instruments/dial';
import { gate } from './instruments/gate';
import { loupe } from './instruments/loupe';
import { run } from './setup';
import { stage } from './stage';

// In the order of the page: what sits above has to be measured first.
void run([stage, dial, gate, loupe, closing, footer, clips, ...chrome]);
