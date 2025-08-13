import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import(
        './pages/product-viability-calculator/product-viability-calculator'
      ).then((m) => m.ProductViabilityCalculator),
  },
  {
    path: '**',
    pathMatch: 'full',
    redirectTo: '',
  },
];
