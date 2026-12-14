import { Routes } from '@angular/router';
import { authGuard, guestGuard, homeGuard, householdGuard, sectionGuard } from './core/guards';
import { Shell } from './layout/shell';

export const routes: Routes = [
  // Sin sesión
  { path: 'entrar', canActivate: [guestGuard], title: 'Entrar · Hogar', loadComponent: () => import('./auth/login.page').then((m) => m.LoginPage) },
  { path: 'registro', canActivate: [guestGuard], title: 'Crear cuenta · Hogar', loadComponent: () => import('./auth/register.page').then((m) => m.RegisterPage) },
  // Con o sin sesión: la página explica qué hacer en cada caso
  { path: 'invitacion/:token', title: 'Invitación · Hogar', loadComponent: () => import('./households/invitation.page').then((m) => m.InvitationPage) },
  // Con sesión pero aún sin casa
  { path: 'bienvenida', canActivate: [authGuard], title: 'Bienvenida · Hogar', loadComponent: () => import('./households/welcome.page').then((m) => m.WelcomePage) },

  // La app: sesión y al menos una casa. Cada módulo tiene sus propias rutas y se carga al entrar en él.
  {
    path: '',
    component: Shell,
    canActivate: [authGuard, householdGuard],
    children: [
      { path: '', pathMatch: 'full', canActivate: [homeGuard], children: [] },
      // Tareas lleva dentro Notas e Ideas, que se puede usar aunque la casa oculte las tareas: cada pestaña tiene su guard.
      { path: 'tareas', loadChildren: () => import('./tasks/tasks.routes').then((m) => m.TASKS_ROUTES) },
      { path: 'calendario', canActivate: [sectionGuard('calendario')], loadChildren: () => import('./calendar/calendar.routes').then((m) => m.CALENDAR_ROUTES) },
      { path: 'ideas', redirectTo: 'tareas/ideas' },
      { path: 'notas', redirectTo: 'tareas/notas' },
      { path: 'recetas', canActivate: [sectionGuard('recetas')], loadChildren: () => import('./recipes/recipes.routes').then((m) => m.RECIPES_ROUTES) },
      { path: 'gastos', canActivate: [sectionGuard('gastos')], loadChildren: () => import('./expenses/expenses.routes').then((m) => m.EXPENSES_ROUTES) },
      { path: 'inventario', canActivate: [sectionGuard('inventario')], loadChildren: () => import('./inventory/inventory.routes').then((m) => m.INVENTORY_ROUTES) },
      { path: 'mantenimiento', canActivate: [sectionGuard('mantenimiento')], title: 'Mantenimiento · Hogar', loadComponent: () => import('./maintenance/maintenance.page').then((m) => m.MaintenancePage) },
      { path: 'compra', canActivate: [sectionGuard('compra')], title: 'Compra · Hogar', loadComponent: () => import('./shopping/shopping.page').then((m) => m.ShoppingPage) },
      { path: 'cuenta', title: 'Tu cuenta · Hogar', loadComponent: () => import('./account/account.page').then((m) => m.AccountPage) },
      { path: 'casa', title: 'Casa · Hogar', loadComponent: () => import('./households/household.page').then((m) => m.HouseholdPage) },
    ],
  },
  { path: '**', redirectTo: '' },
];
