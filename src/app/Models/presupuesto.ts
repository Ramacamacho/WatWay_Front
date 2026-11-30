// Coincide con PresupuestoDTO.java (montos en dólares)
export interface Presupuesto {
  limites: Record<string, number>; // { CASA: 600, COMIDA: 300, ... }
  metaAhorro: number;
  personalizado: boolean;          // false = está viendo los valores de base
}
