import { DecimalPipe } from '@angular/common';
import {
  Component,
  computed,
  effect,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { CalculatorInputs, CalculatorOutputs, ScoreResult } from '@core/models';

/**
 * Calculadora de viabilidad para productos con integración de scoring.
 * - Standalone Component (Angular 16+ / 20)
 * - Tailwind (negro/dorado) en estilos inline
 * - Lógica basada en variables que el usuario definió
 */

@Component({
  selector: 'app-product-viability-calculator',
  imports: [ReactiveFormsModule, DecimalPipe],
  templateUrl: './product-viability-calculator.html',
  styleUrl: './product-viability-calculator.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductViabilityCalculator {
  private readonly fb = inject(FormBuilder);

  form: FormGroup = this.fb.group({
    paisTienda: ['Colombia'],
    equivalenciaTasa: [1, [Validators.required, Validators.min(0.000001)]],
    utilidadPorcentaje: [
      10,
      [Validators.required, Validators.min(0), Validators.max(95)],
    ],
    impuestosPorcentaje: [
      0,
      [Validators.required, Validators.min(0), Validators.max(95)],
    ],
    efectividadPorcentaje: [
      75,
      [Validators.required, Validators.min(1), Validators.max(100)],
    ],
    canceladosPorcentaje: [
      10,
      [Validators.required, Validators.min(0), Validators.max(95)],
    ],
    cpaPorcentaje: [
      20,
      [Validators.required, Validators.min(0), Validators.max(95)],
    ],

    precioProveedor: [40000, [Validators.required, Validators.min(0)]],
    fleteBase: [15500, [Validators.required, Validators.min(0)]],
    fullfilment: [0, [Validators.required, Validators.min(0)]],

    cpaCosteadoChecked: [false],
    cpaCosteadoCop: [0, [Validators.min(0)]],
    cpa2: [15000, [Validators.min(0)]],

    precioVentaReal: [0, [Validators.min(0)]],
    precioCompetencia: [0, [Validators.min(0)]],
  });

  // ====== Cálculo principal ======
  out = computed<CalculatorOutputs>(() => {
    const v = this.form.value as any as CalculatorInputs;

    // Normaliza %
    const util = (v.utilidadPorcentaje ?? 0) / 100;
    const imp = (v.impuestosPorcentaje ?? 0) / 100;
    const efect = (v.efectividadPorcentaje ?? 100) / 100; // 0..1
    const canc = (v.canceladosPorcentaje ?? 0) / 100; // 0..1
    const cpaPct = (v.cpaPorcentaje ?? 0) / 100; // 0..1

    // 1) Flete ajustado por efectividad (ej. 15.5K / 0.75 = 20.666K)
    const fleteConDevol = safeDiv(
      v.fleteBase * (v.equivalenciaTasa || 1),
      efect
    );

    // 2) Costos base (sin CPA ni impuestos dependientes del precio)
    const costosBase =
      (v.precioProveedor + v.fullfilment) * (v.equivalenciaTasa || 1) +
      fleteConDevol;

    // 3) Selección de CPA usado para PRECIO SUGERIDO
    //    - Si CPA costeado está marcado: usamos cpaCosteadoCop (fijo)
    //    - Si NO: se usa CPA% efectivo = cpa% ajustado por cancelados (cpa%/(1-cancelados))
    const cpaPctEfectivo = !v.cpaCosteadoChecked
      ? safeDiv(cpaPct, 1 - canc)
      : 0; // 0.2/(1-0.1) => 22.22%

    // 4) Resolver PV sugerido según el modo
    let pvSugerido = 0,
      cpaUsado = 0,
      costosTotales = 0,
      utilidadSug = 0;

    if (v.cpaCosteadoChecked) {
      // Precio = (costosBase + CPA fijo) / (1 - util - imp)
      const denom = 1 - util - imp;
      pvSugerido =
        denom > 0
          ? (costosBase + v.cpaCosteadoCop * (v.equivalenciaTasa || 1)) / denom
          : Infinity;
      cpaUsado = v.cpaCosteadoCop * (v.equivalenciaTasa || 1);
    } else {
      // Precio = costosBase / (1 - util - imp - CPA%efectivo)
      const denom = 1 - util - imp - cpaPctEfectivo;
      pvSugerido = denom > 0 ? costosBase / denom : Infinity;
      cpaUsado = pvSugerido * cpaPctEfectivo; // implícito
    }

    // 5) Costos Totales y Utilidad con PV sugerido
    costosTotales = pvSugerido * (1 - util - imp);
    utilidadSug = pvSugerido * util;

    // 6) Con PV REAL (si 0, usamos PV sugerido)
    const precioElegido =
      v.precioVentaReal && v.precioVentaReal > 0
        ? v.precioVentaReal * (v.equivalenciaTasa || 1)
        : pvSugerido;
    // margen antes de ads = P*(1-imp) - costosBase
    const margenPreAds = precioElegido * (1 - imp) - costosBase;
    const beCPA = Math.max(0, margenPreAds);
    const roasEq = margenPreAds > 0 ? precioElegido / margenPreAds : Infinity;

    // Utilidad con PV real, considerando el mismo CPA usado del cálculo sugerido
    const utilidadReal = precioElegido * (1 - imp) - (costosBase + cpaUsado);
    const pctUtilReal =
      precioElegido > 0 ? (utilidadReal / precioElegido) * 100 : -100;

    return {
      fleteConDevoluciones: round(fleteConDevol),
      cpaPorcentajeEfectivo: cpaPctEfectivo,
      cpaUsadoCop: round(cpaUsado),
      costosTotales: round(costosTotales),
      precioVentaSugerido: round(pvSugerido),
      utilidadConPVSugerido: round(utilidadSug),
      utilidadConPVReal: round(utilidadReal),
      porcentajeUtilidadConPVReal: round(pctUtilReal, 2),
      cpaBreakevenCop: round(beCPA),
      roasEquilibrio: round(roasEq, 2),
    };
  });

  // ====== Scoring (simplificado, aprovecha los cálculos de economía) ======
  score = computed<ScoreResult>(() => {
    const o = this.out();
    const v = this.form.value as any as CalculatorInputs;
    const price =
      v.precioVentaReal && v.precioVentaReal > 0
        ? v.precioVentaReal
        : o.precioVentaSugerido;

    const unitMarginPct = price > 0 ? (o.cpaBreakevenCop / price) * 100 : 0; // margen antes de ads como % del precio

    const w = {
      unit: 0.25,
      demand: 0.15,
      sat: 0.1,
      creative: 0.15,
      social: 0.1,
      ops: 0.1,
      targeting: 0.07,
      policy: 0.04,
      season: 0.02,
      wa: 0.02,
    };

    // Subscores base (sin inputs externos aún)
    const unit = clamp(unitMarginPct, 0, 100);
    const demand = 50; // placeholder hasta integrar tendencias/keywords
    const sat = 50; // placeholder hasta integrar competencia real
    const creative = 80; // auriculares TWS suelen tener hooks potentes
    const social = 50; // placeholder
    const ops = 80; // asumimos proveedores suficientes si no se indica lo contrario
    const targeting = 75; // intereses amplios
    // Riesgo de políticas: si nombre contiene marcas registradas, penaliza (aquí solo ejemplo)
    const policy = 70; // genérico (mejorable si se evita marca registrada)
    const season = 50; // evergreen
    const wa = 100; // buen fit con WhatsApp

    const score =
      unit * w.unit +
      demand * w.demand +
      sat * w.sat +
      creative * w.creative +
      social * w.social +
      ops * w.ops +
      targeting * w.targeting +
      policy * w.policy +
      season * w.season +
      wa * w.wa;
    const verdict =
      score >= 75
        ? 'TEST_NOW'
        : score >= 60
        ? 'TEST_CAUTION'
        : score >= 45
        ? 'BACKBURNER'
        : 'DO_NOT_TEST';

    const notes: string[] = [];
    if (unitMarginPct < 30)
      notes.push(
        'Margen antes de ads <30%: sube precio, reduce COGS o usa bundles.'
      );
    if (o.roasEquilibrio > 3)
      notes.push('ROAS de equilibrio alto: necesitarás creativos muy fuertes.');

    return {
      score: round(score, 1),
      verdict,
      beCPA: o.cpaBreakevenCop,
      beROAS: o.roasEquilibrio,
      notes,
    };
  });
}
