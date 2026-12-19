import type { Routes } from '@angular/router';

export const routes: Routes = [
	{ path: '', pathMatch: 'full', title: 'Tanks · AquaLight', loadComponent: () => import('./pages/dashboard/dashboard-page').then((m) => m.DashboardPage) },
	{ path: 'tank/:id', title: 'Tank · AquaLight', loadComponent: () => import('./pages/tank/tank-page').then((m) => m.TankPage) },
	{ path: 'program/:programId', title: 'Program · AquaLight', loadComponent: () => import('./pages/tank/tank-page').then((m) => m.TankPage) },
	{ path: 'library', title: 'Library · AquaLight', loadComponent: () => import('./library/library-page').then((m) => m.LibraryPage) },
	{ path: 'settings', title: 'Settings · AquaLight', loadComponent: () => import('./pages/settings/settings-page').then((m) => m.SettingsPage) },
	{ path: '**', redirectTo: '' },
];
