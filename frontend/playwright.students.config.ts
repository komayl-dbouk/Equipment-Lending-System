import { defineConfig } from '@playwright/test';
import real from './playwright.real.config';

export default defineConfig({ ...real, testMatch: '**/students.real.ts' });
