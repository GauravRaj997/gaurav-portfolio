import { chrome } from './chrome';
import { footer } from './scenes/closing';
import { run } from './setup';

void run([footer, ...chrome]);
