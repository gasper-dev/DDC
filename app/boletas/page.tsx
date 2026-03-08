'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Navigation } from '@/components/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  FileText, 
  AlertCircle, 
  CheckCircle2, 
  AlertTriangle,
  Download,
  Users,
  DollarSign
} from 'lucide-react';
import { getCorteros, getVendedores, getDeducciones } from '@/lib/store';
import { validarDeducciones, prepararBoletasData, generarBoletasPDF } from '@/lib/pdf-utils';
import type { Cortero, Vendedor, Deduccion, ErrorInconsistencia, BoletaData } from '@/lib/types';

export default function BoletasPage() {
  const router = useRouter();
  const [corteros, setCorteros] = useState<Cortero[]>([]);
  const [vendedores, setVendedores] = useState<Vendedor[]>([]);
  const [deducciones, setDeducciones] = useState<Deduccion[]>([]);
  const [errores, setErrores] = useState<ErrorInconsistencia[]>([]);
  const [generando, setGenerando] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);

  // Filtros y selección
  const [filtroFrente, setFiltroFrente] = useState<string | null>(null);
  const [filtroSupervisor, setFiltroSupervisor] = useState<string | null>(null);
  const [busquedaCortero, setBusquedaCortero] = useState<string>('');
  const [boletasSeleccionadas, setBoletasSeleccionadas] = useState<Set<number>>(new Set());

  useEffect(() => {
    setCorteros(getCorteros());
    setVendedores(getVendedores());
    setDeducciones(getDeducciones());
  }, []);

  // Validar deducciones
  useEffect(() => {
    if (corteros.length > 0 && vendedores.length > 0) {
      const erroresValidacion = validarDeducciones(corteros, deducciones, vendedores);
      setErrores(erroresValidacion);
    }
  }, [corteros, deducciones, vendedores]);

  // Preparar datos de boletas
  const boletasData = useMemo<BoletaData[]>(() => {
    if (corteros.length === 0) return [];
    return prepararBoletasData(corteros, deducciones, vendedores);
  }, [corteros, deducciones, vendedores]);

  // Filtrado por frente, supervisor y búsqueda de cortero
  const boletasFiltradas = useMemo(() => {
    return boletasData.filter(b => {
      const cumpleFrente = filtroFrente ? b.cortero.frente === filtroFrente : true;
      const cumpleSupervisor = filtroSupervisor ? b.cortero.super === filtroSupervisor : true;
      const cumpleBusqueda = busquedaCortero
        ? b.cortero.cortero.toLowerCase().includes(busquedaCortero.toLowerCase())
        : true;
      return cumpleFrente && cumpleSupervisor && cumpleBusqueda;
    });
  }, [boletasData, filtroFrente, filtroSupervisor, busquedaCortero]);

  // Estadísticas
  const estadisticas = useMemo(() => {
    const totalSalarios = corteros.reduce((sum, c) => sum + c.salario, 0);
    const totalDeducciones = deducciones.reduce((sum, d) => sum + d.monto, 0);
    const totalNeto = totalSalarios - totalDeducciones;
    const corterosSinDeducciones = corteros.filter(c => 
      !deducciones.some(d => d.cortero_id === c.id && d.monto > 0)
    ).length;

    return {
      totalCorteros: corteros.length,
      totalSalarios,
      totalDeducciones,
      totalNeto,
      corterosSinDeducciones,
      corterosConError: errores.length
    };
  }, [corteros, deducciones, errores]);

  const handleGenerarPDF = () => {
    if (errores.length > 0) {
      alert('Hay salarios negativos. Corrige los errores antes de generar las boletas.');
      return;
    }

    const boletasParaPDF = boletasSeleccionadas.size > 0
      ? boletasFiltradas.filter(b => boletasSeleccionadas.has(b.cortero.id))
      : boletasFiltradas;

    if (boletasParaPDF.length === 0) {
      alert('Selecciona al menos una boleta para generar PDF.');
      return;
    }

    setGenerando(true);
    try {
      generarBoletasPDF(boletasParaPDF);
      setSuccess('Boletas generadas correctamente.');
      setTimeout(() => setSuccess(null), 5000);
    } catch (error) {
      console.error('Error generando PDF:', error);
    }
    setGenerando(false);
  };

  const handleDeseleccionarTodo = () => setBoletasSeleccionadas(new Set());

  if (corteros.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="mx-auto max-w-4xl px-4 py-8">
          <Alert className="border-warning bg-warning/10">
            <AlertCircle className="h-4 w-4 text-warning" />
            <AlertDescription className="text-warning">
              No hay datos de corteros cargados.{' '}
              <Button 
                variant="link" 
                className="h-auto p-0 text-warning underline"
                onClick={() => router.push('/')}
              >
                Cargar archivo Excel
              </Button>
            </AlertDescription>
          </Alert>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="mx-auto max-w-6xl px-4 py-8">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Boletas de Pago</h2>
            <p className="mt-1 text-muted-foreground">
              Semana {corteros[0]?.semana} - Validación y generación de PDF
            </p>
          </div>
          <Button 
            onClick={handleGenerarPDF} 
            disabled={generando || errores.length > 0}
            className="w-full sm:w-auto"
          >
            <Download className="mr-2 h-4 w-4" />
            {generando ? 'Generando...' : 'Generar Boletas PDF'}
          </Button>
        </div>

        {/* Success */}
        {success && (
          <Alert className="mb-4 border-primary bg-primary/10">
            <CheckCircle2 className="h-4 w-4 text-primary" />
            <AlertDescription className="text-primary">{success}</AlertDescription>
          </Alert>
        )}

        {/* Filtros y búsqueda */}
        <div className="mb-6 flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Buscar Cortero</label>
            <input
              type="text"
              value={busquedaCortero}
              onChange={(e) => setBusquedaCortero(e.target.value)}
              placeholder="Nombre del cortero..."
              className="rounded border bg-background text-foreground border-border p-2 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary dark:bg-background dark:text-foreground dark:border-border"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Filtrar por Frente</label>
            <select
              value={filtroFrente ?? ''}
              onChange={(e) => setFiltroFrente(e.target.value || null)}
              className="rounded border bg-background text-foreground border-border p-2 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary dark:bg-background dark:text-foreground dark:border-border"
            >
              <option value="">Todos</option>
              {[...new Set(corteros.map(c => c.frente))].map(frente => (
                <option key={frente} value={frente}>{frente}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Filtrar por Supervisor</label>
            <select
              value={filtroSupervisor ?? ''}
              onChange={(e) => setFiltroSupervisor(e.target.value || null)}
              className="rounded border bg-background text-foreground border-border p-2 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary dark:bg-background dark:text-foreground dark:border-border"
            >
              <option value="">Todos</option>
              {[...new Set(corteros.map(c => c.super))].map(supervisor => (
                <option key={supervisor} value={supervisor}>{supervisor}</option>
              ))}
            </select>
          </div>

          <Button variant="outline" onClick={handleDeseleccionarTodo} className="h-10">
            Deseleccionar Todo
          </Button>
        </div>

        {/* Estadísticas */}
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* ... tarjetas de estadísticas igual que antes ... */}
        </div>

        {/* Reporte de errores */}
        {errores.length > 0 && (
          <Card className="mb-6 border-destructive bg-destructive/5">
            {/* ... igual que antes ... */}
          </Card>
        )}

        {/* Vista previa de boletas con checkboxes */}
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-card-foreground">
              <FileText className="h-5 w-5 text-primary" />
              Vista Previa de Boletas
            </CardTitle>
            <CardDescription>
              {boletasFiltradas.length} boletas listas para generar (12 por página)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {boletasFiltradas.slice(0, 12).map((boleta) => (
                <div 
                  key={boleta.cortero.id}
                  className={`rounded-lg border p-4 flex flex-col gap-2 ${
                    boleta.netoAPagar < 0 
                      ? 'border-destructive bg-destructive/5' 
                      : 'border-border bg-secondary'
                  }`}
                >
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={boletasSeleccionadas.has(boleta.cortero.id)}
                      onChange={(e) => {
                        const nuevaSeleccion = new Set(boletasSeleccionadas);
                        if (e.target.checked) nuevaSeleccion.add(boleta.cortero.id);
                        else nuevaSeleccion.delete(boleta.cortero.id);
                        setBoletasSeleccionadas(nuevaSeleccion);
                      }}
                    />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-foreground">{boleta.cortero.cortero}</p>
                      <p className="text-xs text-muted-foreground">{boleta.cortero.frente}</p>
                    </div>
                    <span className="text-xs text-muted-foreground">S{boleta.cortero.semana}</span>
                  </label>

                  <div className="space-y-1 border-t border-border pt-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Salario:</span>
                      <span className="font-medium text-foreground">
                        L {boleta.cortero.salario.toLocaleString()}
                      </span>
                    </div>
                    {boleta.deducciones.map((ded, i) => (
                      <div key={i} className="flex justify-between">
                        <span className="text-muted-foreground">{ded.vendedor}:</span>
                        <span className="text-destructive">-L {ded.monto.toLocaleString()}</span>
                      </div>
                    ))}
                    <div className="flex justify-between border-t border-border pt-1">
                      <span className="font-medium text-foreground">Neto:</span>
                      <span className={`font-bold ${boleta.netoAPagar < 0 ? 'text-destructive' : 'text-primary'}`}>
                        L {boleta.netoAPagar.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {boletasFiltradas.length > 12 && (
              <p className="mt-4 text-center text-sm text-muted-foreground">
                Mostrando 12 de {boletasFiltradas.length} boletas
              </p>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}