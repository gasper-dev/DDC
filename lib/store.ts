'use client';

import type { DDCData, Vendedor, Cortero, Deduccion } from './types';

const STORAGE_KEY = 'ddc_data';

const defaultData: DDCData = {
  vendedores: [],
  corteros: [],
  deducciones: [],
  semanaActual: null,
};

export function getData(): DDCData {
  if (typeof window === 'undefined') return defaultData;
  
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return defaultData;
    return JSON.parse(stored) as DDCData;
  } catch {
    return defaultData;
  }
}

export function saveData(data: DDCData): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function getVendedores(): Vendedor[] {
  return getData().vendedores;
}

export function saveVendedores(vendedores: Vendedor[]): void {
  const data = getData();
  data.vendedores = vendedores;
  saveData(data);
}

export function addVendedor(nombre: string): Vendedor {
  const data = getData();
  const newId = data.vendedores.length > 0 
    ? Math.max(...data.vendedores.map(v => v.id)) + 1 
    : 1;
  const newVendedor: Vendedor = { id: newId, nombre };
  data.vendedores.push(newVendedor);
  saveData(data);
  return newVendedor;
}

export function removeVendedor(id: number): void {
  const data = getData();
  data.vendedores = data.vendedores.filter(v => v.id !== id);
  // También eliminar deducciones del vendedor
  data.deducciones = data.deducciones.filter(d => d.vendedor_id !== id);
  saveData(data);
}

export function getCorteros(): Cortero[] {
  return getData().corteros;
}

export function saveCorteros(corteros: Cortero[]): void {
  const data = getData();
  data.corteros = corteros;
  if (corteros.length > 0) {
    data.semanaActual = corteros[0].semana;
  }
  saveData(data);
}

export function getDeducciones(): Deduccion[] {
  return getData().deducciones;
}

export function saveDeducciones(deducciones: Deduccion[]): void {
  const data = getData();
  data.deducciones = deducciones;
  saveData(data);
}

export function saveDeduccionesVendedor(vendedorId: number, nuevasDeducciones: Deduccion[]): void {
  const data = getData();
  // Eliminar deducciones existentes del vendedor
  const otherDeducciones = data.deducciones.filter(d => d.vendedor_id !== vendedorId);
  // Agregar las nuevas deducciones del vendedor
  data.deducciones = [...otherDeducciones, ...nuevasDeducciones];
  saveData(data);
}

export function getDeduccionesPorVendedor(vendedorId: number): Deduccion[] {
  return getDeducciones().filter(d => d.vendedor_id === vendedorId);
}

export function getDeduccionesPorCortero(corteroId: string): Deduccion[] {
  return getDeducciones().filter(d => d.cortero_id === corteroId);
}

export function getTotalDeduccionesCortero(corteroId: string): number {
  return getDeduccionesPorCortero(corteroId).reduce((sum, d) => sum + d.monto, 0);
}

export function updateCorteroSalario(corteroId: string, nuevoSalario: number): void {
  const data = getData();
  const cortero = data.corteros.find(c => c.id === corteroId);
  if (cortero) {
    cortero.salario = nuevoSalario;
    saveData(data);
  }
}

export function updateDeduccion(corteroId: string, vendedorId: number, nuevoMonto: number): void {
  const data = getData();
  const index = data.deducciones.findIndex(
    d => d.cortero_id === corteroId && d.vendedor_id === vendedorId
  );
  
  if (nuevoMonto === 0) {
    // Si el monto es 0, eliminar la deducción
    if (index !== -1) {
      data.deducciones.splice(index, 1);
    }
  } else if (index !== -1) {
    data.deducciones[index].monto = nuevoMonto;
  } else {
    data.deducciones.push({ cortero_id: corteroId, vendedor_id: vendedorId, monto: nuevoMonto });
  }
  
  saveData(data);
}

export function deleteDeduccion(corteroId: string, vendedorId: number): void {
  const data = getData();
  data.deducciones = data.deducciones.filter(
    d => !(d.cortero_id === corteroId && d.vendedor_id === vendedorId)
  );
  saveData(data);
}

export function clearAllData(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
}

export function importData(jsonData: DDCData): void {
  saveData(jsonData);
}

export function exportData(): DDCData {
  return getData();
}
