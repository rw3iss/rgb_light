import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		env: { LOG_QUIET: '1' },
		testTimeout: 15000,
		include: ['test/**/*.test.ts'],
	},
});
