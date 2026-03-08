import jsPDF from 'jspdf';
import type { Cortero, Vendedor, Deduccion, BoletaData, ErrorInconsistencia } from './types';

export interface GeneracionBoletasResult {
  success: boolean;
  errores?: ErrorInconsistencia[];
}

export function validarDeducciones(
  corteros: Cortero[],
  deducciones: Deduccion[],
  vendedores: Vendedor[]
): ErrorInconsistencia[] {
  const errores: ErrorInconsistencia[] = [];

  corteros.forEach(cortero => {
    const deduccionesCortero = deducciones.filter(d => d.cortero_id === cortero.id);
    const totalDeducciones = deduccionesCortero.reduce((sum, d) => sum + d.monto, 0);
    const neto = cortero.salario - totalDeducciones;

    if (neto < 0) {
      // Encontrar el vendedor principal (el que más dedujo)
      const deduccionMayor = deduccionesCortero.reduce((max, d) => 
        d.monto > max.monto ? d : max
      , { monto: 0, vendedor_id: 0 });

      const vendedor = vendedores.find(v => v.id === deduccionMayor.vendedor_id);

      errores.push({
        cortero: cortero.cortero,
        cortero_id: cortero.id,
        vendedor: vendedor?.nombre || 'Desconocido',
        salario: cortero.salario,
        totalDeducciones,
        diferencia: neto
      });
    }
  });

  return errores;
}

export function prepararBoletasData(
  corteros: Cortero[],
  deducciones: Deduccion[],
  vendedores: Vendedor[]
): BoletaData[] {
  return corteros.map(cortero => {
    const deduccionesCortero = deducciones.filter(d => d.cortero_id === cortero.id);
    const deduccionesDetalle = deduccionesCortero
      .filter(d => d.monto > 0)
      .map(d => {
        const vendedor = vendedores.find(v => v.id === d.vendedor_id);
        return {
          vendedor: vendedor?.nombre || 'Desconocido',
          monto: d.monto
        };
      });

    const totalDeducciones = deduccionesCortero.reduce((sum, d) => sum + d.monto, 0);

    return {
      cortero,
      deducciones: deduccionesDetalle,
      totalDeducciones,
      netoAPagar: cortero.salario - totalDeducciones
    };
  });
}

export function generarBoletasPDF(boletas: BoletaData[]): void {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter' // 216 x 279 mm
  });

  const pageWidth = 216;
  const pageHeight = 279;
  const margin = 8;
  const cols = 3;
  const rows = 4;
  const boletaWidth = (pageWidth - margin * 2 - (cols - 1) * 4) / cols;
  const boletaHeight = (pageHeight - margin * 2 - (rows - 1) * 4) / rows;

  let currentPage = 0;

  boletas.forEach((boleta, index) => {
    const pageIndex = Math.floor(index / 12);
    const posInPage = index % 12;
    const col = posInPage % cols;
    const row = Math.floor(posInPage / cols);

    // Nueva página si es necesario
    if (pageIndex > currentPage) {
      pdf.addPage();
      currentPage = pageIndex;
    }

    const x = margin + col * (boletaWidth + 4);
    const y = margin + row * (boletaHeight + 4);

    drawBoleta(pdf, boleta, x, y, boletaWidth, boletaHeight);
  });

  pdf.save(`boletas_semana_${boletas[0]?.cortero.semana || 'X'}.pdf`);
}

function drawBoleta(
  pdf: jsPDF,
  boleta: BoletaData,
  x: number,
  y: number,
  width: number,
  height: number
): void {
  // Borde de la boleta
  pdf.setDrawColor(200, 200, 200);
  pdf.setLineWidth(0.3);
  pdf.rect(x, y, width, height);

  // Header
  pdf.setFillColor(34, 40, 49);
  pdf.rect(x, y, width, 10, 'F');
  
  pdf.setTextColor(255, 255, 255);
  pdf.setFontSize(7);
  pdf.setFont('helvetica', 'bold');
  pdf.text('BOLETA DE PAGO', x + width / 2, y + 4, { align: 'center' });
  
  pdf.setFontSize(6);
  pdf.setFont('helvetica', 'normal');
  pdf.text(`Semana ${boleta.cortero.semana} | ${boleta.cortero.frente}`, x + width / 2, y + 8, { align: 'center' });

  // Contenido
  pdf.setTextColor(0, 0, 0);
  let currentY = y + 14;

  // Nombre del cortero
  pdf.setFontSize(8);
  pdf.setFont('helvetica', 'bold');
  pdf.text(boleta.cortero.cortero, x + 2, currentY);
  currentY += 4;

  // Supervisor
  pdf.setFontSize(6);
  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(100, 100, 100);
  pdf.text(`Sup: ${boleta.cortero.super}`, x + 2, currentY);
  currentY += 5;

  // Línea separadora
  pdf.setDrawColor(220, 220, 220);
  pdf.line(x + 2, currentY, x + width - 2, currentY);
  currentY += 3;

  // Salario base
  pdf.setTextColor(0, 0, 0);
  pdf.setFontSize(6);
  pdf.text('Salario Base:', x + 2, currentY);
  pdf.setFont('helvetica', 'bold');
  pdf.text(`L ${boleta.cortero.salario.toLocaleString()}`, x + width - 2, currentY, { align: 'right' });
  currentY += 4;

  // Deducciones
  if (boleta.deducciones.length > 0) {
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(100, 100, 100);
    pdf.text('Deducciones:', x + 2, currentY);
    currentY += 3;

    boleta.deducciones.forEach(ded => {
      pdf.setTextColor(0, 0, 0);
      pdf.setFont('helvetica', 'normal');
      
      // Truncar nombre del vendedor si es muy largo
      const vendedorText = ded.vendedor.length > 12 
        ? ded.vendedor.substring(0, 12) + '...' 
        : ded.vendedor;
      
      pdf.text(`  ${vendedorText}:`, x + 2, currentY);
      pdf.setTextColor(200, 50, 50);
      pdf.text(`-L ${ded.monto.toLocaleString()}`, x + width - 2, currentY, { align: 'right' });
      currentY += 3;
    });
  }

  // Línea separadora antes del total
  currentY = y + height - 14;
  pdf.setDrawColor(220, 220, 220);
  pdf.line(x + 2, currentY, x + width - 2, currentY);
  currentY += 3;

  // Total deducciones
  pdf.setTextColor(100, 100, 100);
  pdf.setFontSize(6);
  pdf.setFont('helvetica', 'normal');
  pdf.text('Total Ded:', x + 2, currentY);
  pdf.text(`-L ${boleta.totalDeducciones.toLocaleString()}`, x + width - 2, currentY, { align: 'right' });
  currentY += 4;

  // Neto a pagar
  pdf.setFillColor(34, 197, 94);
  pdf.rect(x + 2, currentY - 2, width - 4, 6, 'F');
  
  pdf.setTextColor(255, 255, 255);
  pdf.setFontSize(7);
  pdf.setFont('helvetica', 'bold');
  pdf.text('NETO:', x + 4, currentY + 2);
  pdf.text(`L ${boleta.netoAPagar.toLocaleString()}`, x + width - 4, currentY + 2, { align: 'right' });
}
