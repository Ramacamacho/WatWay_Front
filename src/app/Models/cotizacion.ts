// Coincide con CotizacionDTO.java
export type TipoDolar = 'OFICIAL' | 'BLUE' | 'BOLSA';

export interface Cotizacion {
  tipo: TipoDolar;
  nombre: string;             // "Oficial", "Blue", "MEP"
  compra: number;             // pesos que te dan por 1 dólar
  venta: number;              // pesos que pagás por 1 dólar
  fechaActualizacion: string; // fecha que informa la fuente
  fuente: string;             // "DolarApi"
}
