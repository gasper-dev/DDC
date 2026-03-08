// Tipos del sistema DDC

export interface Vendedor {
  id: number;
  nombre: string;
}

export interface Cortero {
  id: string;
  semana: number;
  frente: string;
  super: string;
  cortero: string;
  salario: number;
}

export interface Deduccion {
  cortero_id: string;
  vendedor_id: number;
  monto: number;
}

export interface DDCData {
  vendedores: Vendedor[];
  corteros: Cortero[];
  deducciones: Deduccion[];
  semanaActual: number | null;
}

export interface BoletaData {
  cortero: Cortero;
  deducciones: Array<{
    vendedor: string;
    monto: number;
  }>;
  totalDeducciones: number;
  netoAPagar: number;
}

export interface ErrorInconsistencia {
  cortero: string;
  cortero_id: string;
  vendedor: string;
  salario: number;
  totalDeducciones: number;
  diferencia: number;
}

export interface DesgloseEfectivo {
  denominacion: number;
  cantidad: number;
  subtotal: number;
}

export const DENOMINACIONES_LEMPIRA = [500, 200, 100, 50, 20, 10, 5, 2, 1];

export const EXCEL_HEADERS = ['semana', 'frente', 'super', 'cortero', 'salario'] as const;
