import { join } from 'node:path';
import type { RadioMode } from '@aqualight/shared';
import { logger } from '../log';
import { profileFor } from './profiles';
import { SimDevice } from './sim-device';

export { SimDevice } from './sim-device';
export { PROFILES, profileFor } from './profiles';

const log = logger('sim');

/**
 * Start `count` simulated brains on 127.0.0.1:(basePort + n). basePort 0 = random free ports.
 * State files live in <home>/sim/<id>.json. `radio.mode` forces the radio mode, `radio.awakeMs` shortens the awake window,
 * `radio.vin` sets the rev F adapter voltage.
 */
export async function startSims(
	count: number,
	basePort: number,
	home: string,
	radio: { mode?: RadioMode; awakeMs?: number; vin?: number } = {},
): Promise<SimDevice[]> {
	const sims: SimDevice[] = [];
	for (let n = 0; n < count; n++) {
		const sim = new SimDevice({
			index: n,
			profile: profileFor(n),
			port: basePort ? basePort + n : 0,
			dataDir: join(home, 'sim'),
			radioMode: radio.mode,
			awakeMs: radio.awakeMs || undefined,
			vin: radio.vin,
		});
		try {
			await sim.start();
			sims.push(sim);
			log.info(`started "${sim.name}" (${sim.id}) at ${sim.url}`);
		} catch (err) {
			log.error(`could not start simulator ${n}`, err);
		}
	}
	return sims;
}
