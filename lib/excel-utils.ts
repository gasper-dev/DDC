import * as XLSX from 'xlsx';
import type { Cortero } from './types';
import { EXCEL_HEADERS } from './types';

export interface ExcelValidationResult {
  success: boolean;
  corteros?: Cortero[];
  error?: string;
}

export function validateExcelHeaders(headers: string[]): boolean {
  const normalizedHeaders = headers.map(h => 
    String(h).toLowerCase().trim()
  );
  
  return EXCEL_HEADERS.every(required => 
    normalizedHeaders.includes(required)
  );
}

export function parseExcelFile(file: File): Promise<ExcelValidationResult> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        
        // Obtener datos como JSON
        const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { 
          header: 1,
          raw: true
        }) as unknown[][];
        
        if (jsonData.length < 2) {
          resolve({ success: false, error: 'El archivo está vacío o no tiene datos.' });
          return;
        }
        
        // Validar encabezados
        const headers = jsonData[0] as string[];
        if (!validateExcelHeaders(headers)) {
          resolve({ 
            success: false, 
            error: `El archivo debe contener exactamente estos encabezados: ${EXCEL_HEADERS.join(', ')}` 
          });
          return;
        }
        
        // Mapear índices de columnas
        const normalizedHeaders = headers.map(h => String(h).toLowerCase().trim());
        const headerIndices = {
          semana: normalizedHeaders.indexOf('semana'),
          frente: normalizedHeaders.indexOf('frente'),
          super: normalizedHeaders.indexOf('super'),
          cortero: normalizedHeaders.indexOf('cortero'),
          salario: normalizedHeaders.indexOf('salario'),
        };
        
        // Procesar filas de datos
        const corteros: Cortero[] = [];
        
        for (let i = 1; i < jsonData.length; i++) {
          const row = jsonData[i] as (string | number)[];
          
          if (!row || row.length === 0) continue;
          
          const semana = Number(row[headerIndices.semana]);
          const frente = String(row[headerIndices.frente] || '').trim();
          const superv = String(row[headerIndices.super] || '').trim();
          const corteroNombre = String(row[headerIndices.cortero] || '').trim();
          const salario = Number(row[headerIndices.salario]) || 0;
          
          if (!corteroNombre) continue;
          
          // Generar ID único basado en semana + frente + cortero
          const id = `${semana}-${frente}-${corteroNombre}`.replace(/\s+/g, '_');
          
          corteros.push({
            id,
            semana,
            frente,
            super: superv,
            cortero: corteroNombre,
            salario,
          });
        }
        
        if (corteros.length === 0) {
          resolve({ success: false, error: 'No se encontraron datos válidos en el archivo.' });
          return;
        }
        
        resolve({ success: true, corteros });
        
      } catch (error) {
        resolve({ 
          success: false, 
          error: `Error al procesar el archivo: ${error instanceof Error ? error.message : 'Error desconocido'}` 
        });
      }
    };
    
    reader.onerror = () => {
      resolve({ success: false, error: 'Error al leer el archivo.' });
    };
    
    reader.readAsBinaryString(file);
  });
}

export function generateTemplateExcel(): void {
  const templateData = [
    ['semana', 'frente', 'super', 'cortero', 'salario'],
    [22, 'Frente A', 'Gaspar Tabora', 'Pedro López', 3500],
  ];
  
  const worksheet = XLSX.utils.aoa_to_sheet(templateData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Plantilla');
  
  // Ajustar anchos de columna
  worksheet['!cols'] = [
    { wch: 10 }, // semana
    { wch: 15 }, // frente
    { wch: 20 }, // super
    { wch: 25 }, // cortero
    { wch: 12 }, // salario
  ];
  
  XLSX.writeFile(workbook, 'plantilla_corteros.xlsx');
}
