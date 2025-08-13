export interface CalculatorInputs {
  precioProveedor: number; // COP
  fleteBase: number; // COP
  fullfilment: number; // COP
  cpa2: number; // COP (solo si NO se usa CPA costeado ni CPA%)
  cpaCosteadoChecked: boolean; // Usa CPA costeado fijo en COP
  cpaCosteadoCop: number; // COP (si cpaCosteadoChecked = true)
  precioVentaReal: number; // COP (0 si no definido)

  paisTienda: string; // "Colombia", etc. (informativo)
  equivalenciaTasa: number; // multiplicador de moneda (1 si ya está en COP)
  utilidadPorcentaje: number; // ej. 10 => 10%
  efectividadPorcentaje: number; // ej. 75 => 75%  (se usa para ajustar flete)
  cpaPorcentaje: number; // ej. 20 => 20%   (se usa si NO hay CPA costeado)
  canceladosPorcentaje: number; // ej. 10 => 10%   (afecta CPA%)
  impuestosPorcentaje: number; // ej. 0 => 0%

  precioCompetencia: number; // COP (informativo)
}

export interface CalculatorOutputs {
  fleteConDevoluciones: number;
  cpaPorcentajeEfectivo: number; // si aplica
  cpaUsadoCop: number; // CPA estimado incluido en el cálculo del PV sugerido
  costosTotales: number; // (en base al PV sugerido)
  precioVentaSugerido: number;
  utilidadConPVSugerido: number;
  utilidadConPVReal: number; // con PV real y CPA usado
  porcentajeUtilidadConPVReal: number;
  cpaBreakevenCop: number; // BE-CPA con PV elegido (Real si >0, sino Sugerido)
  roasEquilibrio: number; // P / margen_pre_ads
}

export interface ScoreResult {
  score: number; // 0..100
  verdict: 'TEST_NOW' | 'TEST_CAUTION' | 'BACKBURNER' | 'DO_NOT_TEST';
  beCPA: number;
  beROAS: number;
  notes: string[];
}
