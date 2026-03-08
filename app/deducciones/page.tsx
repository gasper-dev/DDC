'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Navigation } from '@/components/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { 
  FileSpreadsheet, 
  Save, 
  AlertCircle, 
  CheckCircle2,
  Filter
} from 'lucide-react';
import { 
  getCorteros, 
  getVendedores, 
  getDeducciones,
  saveDeduccionesVendedor 
} from '@/lib/store';
import type { Cortero, Vendedor, Deduccion } from '@/lib/types';

export default function DeduccionesPage() {
  const router = useRouter();
  const [corteros, setCorteros] = useState<Cortero[]>([]);
  const [vendedores, setVendedores] = useState<Vendedor[]>([]);
  const [deducciones, setDeducciones] = useState<Deduccion[]>([]);
  
  // Filtros
  const [filtroFrente, setFiltroFrente] = useState<string>('all');
  const [filtroSuper, setFiltroSuper] = useState<string>('all');
  const [vendedorActual, setVendedorActual] = useState<string>('');
  
  // Estado de deducciones temporales (antes de guardar)
  const [deduccionesTemp, setDeduccionesTemp] = useState<Record<string, number>>({});
  
  // Mensajes
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  
  // Refs para navegación tipo Excel
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    const loadedCorteros = getCorteros();
    const loadedVendedores = getVendedores();
    const loadedDeducciones = getDeducciones();
    
    setCorteros(loadedCorteros);
    setVendedores(loadedVendedores);
    setDeducciones(loadedDeducciones);
    
    if (loadedVendedores.length > 0) {
      setVendedorActual(loadedVendedores[0].id.toString());
    }
  }, []);

  // Cargar deducciones del vendedor actual
  useEffect(() => {
    if (!vendedorActual) return;
    
    const vendedorId = parseInt(vendedorActual);
    const deduccionesVendedor = deducciones.filter(d => d.vendedor_id === vendedorId);
    
    const tempMap: Record<string, number> = {};
    deduccionesVendedor.forEach(d => {
      tempMap[d.cortero_id] = d.monto;
    });
    
    setDeduccionesTemp(tempMap);
  }, [vendedorActual, deducciones]);

  // Obtener valores únicos para filtros
  const frentes = useMemo(() => {
    return [...new Set(corteros.map(c => c.frente))].sort();
  }, [corteros]);

  const supervisores = useMemo(() => {
    const filtered = filtroFrente === 'all' 
      ? corteros 
      : corteros.filter(c => c.frente === filtroFrente);
    return [...new Set(filtered.map(c => c.super))].sort();
  }, [corteros, filtroFrente]);

  // Corteros filtrados
  const corterosFiltrados = useMemo(() => {
    return corteros.filter(c => {
      if (filtroFrente !== 'all' && c.frente !== filtroFrente) return false;
      if (filtroSuper !== 'all' && c.super !== filtroSuper) return false;
      return true;
    });
  }, [corteros, filtroFrente, filtroSuper]);

  // Manejar cambio de deducción
  const handleDeduccionChange = useCallback((corteroId: string, value: string) => {
    const numValue = parseFloat(value) || 0;
    setDeduccionesTemp(prev => ({
      ...prev,
      [corteroId]: numValue
    }));
  }, []);

  // Navegación tipo Excel
  const handleKeyDown = useCallback((e: React.KeyboardEvent, index: number) => {
    if (e.key === 'Tab' || e.key === 'Enter') {
      e.preventDefault();
      const nextIndex = index + 1;
      if (nextIndex < inputRefs.current.length) {
        inputRefs.current[nextIndex]?.focus();
        inputRefs.current[nextIndex]?.select();
      }
    }
  }, []);

  // Guardar deducciones
  const handleGuardar = useCallback(() => {
    if (!vendedorActual) {
      setError('Selecciona un vendedor primero.');
      return;
    }

    const vendedorId = parseInt(vendedorActual);
    const nuevasDeducciones: Deduccion[] = [];

    Object.entries(deduccionesTemp).forEach(([corteroId, monto]) => {
      if (monto > 0) {
        nuevasDeducciones.push({
          cortero_id: corteroId,
          vendedor_id: vendedorId,
          monto
        });
      }
    });

    saveDeduccionesVendedor(vendedorId, nuevasDeducciones);
    
    // Actualizar estado local
    const otherDeducciones = deducciones.filter(d => d.vendedor_id !== vendedorId);
    setDeducciones([...otherDeducciones, ...nuevasDeducciones]);

    const vendedorNombre = vendedores.find(v => v.id === vendedorId)?.nombre;
    setSuccess(`Deducciones de "${vendedorNombre}" guardadas correctamente.`);
    setError(null);
    setTimeout(() => setSuccess(null), 3000);
  }, [vendedorActual, deduccionesTemp, deducciones, vendedores]);

  // Calcular totales
  const totales = useMemo(() => {
    const vendedorId = parseInt(vendedorActual) || 0;
    
    // Total salarios (filtrados)
    const totalSalarios = corterosFiltrados.reduce((sum, c) => sum + c.salario, 0);
    
    // Total deducciones ingresadas (filtradas, vendedor actual)
    const totalDeduccionesVendedor = corterosFiltrados.reduce((sum, c) => {
      return sum + (deduccionesTemp[c.id] || 0);
    }, 0);
    
    // Total deducciones del vendedor actual (todas)
    const totalVendedorGlobal = Object.values(deduccionesTemp).reduce((sum, m) => sum + m, 0);
    
    // Total deducciones de todos los vendedores
    const totalGlobal = deducciones.reduce((sum, d) => sum + d.monto, 0) - 
      deducciones.filter(d => d.vendedor_id === vendedorId).reduce((sum, d) => sum + d.monto, 0) +
      totalVendedorGlobal;
    
    return {
      totalSalarios,
      totalDeduccionesVendedor,
      totalVendedorGlobal,
      totalGlobal
    };
  }, [corterosFiltrados, deduccionesTemp, deducciones, vendedorActual]);

  // Obtener total deducciones por cortero (todos los vendedores)
  const getTotalDeduccionesCortero = useCallback((corteroId: string) => {
    const vendedorId = parseInt(vendedorActual) || 0;
    
    // Deducciones de otros vendedores
    const otrosVendedores = deducciones
      .filter(d => d.cortero_id === corteroId && d.vendedor_id !== vendedorId)
      .reduce((sum, d) => sum + d.monto, 0);
    
    // Deducción del vendedor actual (temporal)
    const actual = deduccionesTemp[corteroId] || 0;
    
    return otrosVendedores + actual;
  }, [deducciones, deduccionesTemp, vendedorActual]);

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

  if (vendedores.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="mx-auto max-w-4xl px-4 py-8">
          <Alert className="border-warning bg-warning/10">
            <AlertCircle className="h-4 w-4 text-warning" />
            <AlertDescription className="text-warning">
              No hay vendedores configurados.{' '}
              <Button 
                variant="link" 
                className="h-auto p-0 text-warning underline"
                onClick={() => router.push('/configuracion')}
              >
                Configurar vendedores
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

      <main className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Deducciones</h2>
            <p className="mt-1 text-muted-foreground">
              Semana {corteros[0]?.semana} - {corteros.length} corteros
            </p>
          </div>
          <Button onClick={handleGuardar} className="w-full sm:w-auto">
            <Save className="mr-2 h-4 w-4" />
            Guardar Deducciones
          </Button>
        </div>

        {error && (
          <Alert className="mb-4 border-destructive bg-destructive/10">
            <AlertCircle className="h-4 w-4 text-destructive" />
            <AlertDescription className="text-destructive">{error}</AlertDescription>
          </Alert>
        )}

        {success && (
          <Alert className="mb-4 border-primary bg-primary/10">
            <CheckCircle2 className="h-4 w-4 text-primary" />
            <AlertDescription className="text-primary">{success}</AlertDescription>
          </Alert>
        )}

        {/* Filtros */}
        <Card className="mb-6 border-border bg-card">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-sm font-medium text-card-foreground">
              <Filter className="h-4 w-4 text-primary" />
              Filtros y Vendedor
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Frente
                </label>
                <Select value={filtroFrente} onValueChange={(v) => {
                  setFiltroFrente(v);
                  setFiltroSuper('all');
                }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Todos los frentes" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los frentes</SelectItem>
                    {frentes.map(f => (
                      <SelectItem key={f} value={f}>{f}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Supervisor
                </label>
                <Select value={filtroSuper} onValueChange={setFiltroSuper}>
                  <SelectTrigger>
                    <SelectValue placeholder="Todos los supervisores" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los supervisores</SelectItem>
                    {supervisores.map(s => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Vendedor (quien aplica deducción)
                </label>
                <Select value={vendedorActual} onValueChange={setVendedorActual}>
                  <SelectTrigger className="border-primary">
                    <SelectValue placeholder="Seleccionar vendedor" />
                  </SelectTrigger>
                  <SelectContent>
                    {vendedores.map(v => (
                      <SelectItem key={v.id} value={v.id.toString()}>{v.nombre}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tabla de Deducciones */}
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-card-foreground">
              <FileSpreadsheet className="h-5 w-5 text-primary" />
              Tabla de Deducciones
            </CardTitle>
            <CardDescription>
              Usa TAB o ENTER para navegar entre celdas. {corterosFiltrados.length} corteros mostrados.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-auto rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead className="bg-secondary">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium text-foreground">Cortero</th>
                    <th className="px-4 py-3 text-right font-medium text-foreground">Salario</th>
                    <th className="px-4 py-3 text-right font-medium text-foreground">
                      Deducción ({vendedores.find(v => v.id.toString() === vendedorActual)?.nombre})
                    </th>
                    <th className="px-4 py-3 text-right font-medium text-foreground">Total Ded.</th>
                    <th className="px-4 py-3 text-right font-medium text-foreground">Neto</th>
                  </tr>
                </thead>
                <tbody>
                  {corterosFiltrados.map((cortero, index) => {
                    const totalDed = getTotalDeduccionesCortero(cortero.id);
                    const neto = cortero.salario - totalDed;
                    const isNegative = neto < 0;

                    return (
                      <tr 
                        key={cortero.id} 
                        className={`border-t border-border ${isNegative ? 'bg-destructive/10' : ''}`}
                      >
                        <td className="px-4 py-2">
                          <div className="font-medium text-foreground">{cortero.cortero}</div>
                          <div className="text-xs text-muted-foreground">
                            {cortero.frente} - {cortero.super}
                          </div>
                        </td>
                        <td className="px-4 py-2 text-right font-medium text-foreground">
                          L {cortero.salario.toLocaleString()}
                        </td>
                        <td className="px-4 py-2">
                          <Input
                            ref={el => { inputRefs.current[index] = el; }}
                            type="number"
                            min="0"
                            step="0.01"
                            value={deduccionesTemp[cortero.id] || ''}
                            onChange={(e) => handleDeduccionChange(cortero.id, e.target.value)}
                            onKeyDown={(e) => handleKeyDown(e, index)}
                            placeholder="0"
                            className="w-28 text-right ml-auto"
                          />
                        </td>
                        <td className="px-4 py-2 text-right font-medium text-muted-foreground">
                          L {totalDed.toLocaleString()}
                        </td>
                        <td className={`px-4 py-2 text-right font-bold ${isNegative ? 'text-destructive' : 'text-primary'}`}>
                          L {neto.toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Footer de Totales */}
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              <div className="rounded-lg bg-secondary p-4">
                <h4 className="text-xs font-medium text-muted-foreground">Totales de Planilla</h4>
                <div className="mt-2 space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Total Salarios:</span>
                    <span className="font-medium text-foreground">
                      L {totales.totalSalarios.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Deducciones (vista):</span>
                    <span className="font-medium text-foreground">
                      L {totales.totalDeduccionesVendedor.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-secondary p-4">
                <h4 className="text-xs font-medium text-muted-foreground">
                  Totales Vendedor: {vendedores.find(v => v.id.toString() === vendedorActual)?.nombre}
                </h4>
                <div className="mt-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Total Deducciones:</span>
                    <span className="font-bold text-primary">
                      L {totales.totalVendedorGlobal.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-primary/10 border border-primary/20 p-4">
                <h4 className="text-xs font-medium text-primary">Totales Globales</h4>
                <div className="mt-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Todas las Deducciones:</span>
                    <span className="font-bold text-primary">
                      L {totales.totalGlobal.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
