'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Navigation } from '@/components/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Download, 
  Upload, 
  AlertCircle, 
  CheckCircle2,
  Search,
  Save,
  Trash2,
  FileJson,
  FileSpreadsheet,
  Edit3
} from 'lucide-react';
import { 
  exportData, 
  importData, 
  getCorteros, 
  getVendedores, 
  getDeducciones,
  saveCorteros,
  updateCorteroSalario,
  updateDeduccion,
  deleteDeduccion
} from '@/lib/store';
import { parseExcelFile } from '@/lib/excel-utils';
import type { DDCData, Cortero, Vendedor, Deduccion } from '@/lib/types';

export default function ExportarPage() {
  const router = useRouter();
  const [corteros, setCorteros] = useState<Cortero[]>([]);
  const [vendedores, setVendedores] = useState<Vendedor[]>([]);
  const [deducciones, setDeducciones] = useState<Deduccion[]>([]);
  
  // Estados para importación
  const [jsonBackup, setJsonBackup] = useState<DDCData | null>(null);
  const [newExcelFile, setNewExcelFile] = useState<File | null>(null);
  
  // Estados para edición
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroVendedor, setFiltroVendedor] = useState<string>('all');
  const [editingCortero, setEditingCortero] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<{ salario?: number; deducciones?: Record<number, number> }>({});
  
  // Mensajes
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    setCorteros(getCorteros());
    setVendedores(getVendedores());
    setDeducciones(getDeducciones());
  }, []);

  // Exportar JSON
  const handleExportJSON = useCallback(() => {
    const data = exportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_ddc_semana_${data.semanaActual || 'X'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    setSuccess('Backup exportado correctamente.');
    setTimeout(() => setSuccess(null), 3000);
  }, []);

  // Importar JSON
  const handleImportJSON = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string) as DDCData;
        
        // Validar estructura
        if (!data.vendedores || !data.corteros || !data.deducciones) {
          setError('El archivo JSON no tiene el formato correcto.');
          return;
        }
        
        importData(data);
        setCorteros(data.corteros);
        setVendedores(data.vendedores);
        setDeducciones(data.deducciones);
        
        setSuccess(`Backup importado: ${data.corteros.length} corteros, ${data.vendedores.length} vendedores, ${data.deducciones.length} deducciones.`);
        setError(null);
        setTimeout(() => setSuccess(null), 5000);
      } catch {
        setError('Error al leer el archivo JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }, []);

  // Cargar JSON de respaldo para actualización masiva
  const handleLoadBackupJSON = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string) as DDCData;
        if (!data.corteros) {
          setError('El archivo JSON no contiene corteros.');
          return;
        }
        setJsonBackup(data);
        setSuccess('JSON de respaldo cargado. Ahora carga el nuevo Excel.');
        setError(null);
      } catch {
        setError('Error al leer el archivo JSON de respaldo.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }, []);

  // Cargar nuevo Excel para actualización masiva
  const handleLoadNewExcel = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!jsonBackup) {
      setError('Primero debes cargar el JSON de respaldo.');
      return;
    }

    const result = await parseExcelFile(file);
    
    if (!result.success || !result.corteros) {
      setError(result.error || 'Error al procesar el Excel.');
      return;
    }

    // Actualizar salarios de corteros existentes
    let actualizados = 0;
    let noEncontrados = 0;

    const updatedCorteros = jsonBackup.corteros.map(cortero => {
      // Buscar por nombre exacto
      const newData = result.corteros!.find(
        nc => nc.cortero.toLowerCase().trim() === cortero.cortero.toLowerCase().trim()
      );
      
      if (newData) {
        actualizados++;
        return { ...cortero, salario: newData.salario, semana: newData.semana };
      }
      noEncontrados++;
      return cortero;
    });

    // Guardar datos actualizados
    saveCorteros(updatedCorteros);
    setCorteros(updatedCorteros);
    
    // Mantener deducciones del backup
    importData({ ...jsonBackup, corteros: updatedCorteros });

    setSuccess(`Actualización masiva completada: ${actualizados} actualizados, ${noEncontrados} no encontrados.`);
    setJsonBackup(null);
    setNewExcelFile(null);
    e.target.value = '';
  }, [jsonBackup]);

  // Filtrar corteros para edición
  const corterosFiltrados = corteros.filter(c => {
    if (searchTerm && !c.cortero.toLowerCase().includes(searchTerm.toLowerCase())) {
      return false;
    }
    return true;
  });

  // Obtener deducciones de un cortero
  const getDeduccionesCortero = useCallback((corteroId: string) => {
    return deducciones.filter(d => d.cortero_id === corteroId);
  }, [deducciones]);

  // Iniciar edición
  const startEditing = useCallback((corteroId: string) => {
    const cortero = corteros.find(c => c.id === corteroId);
    const deduccionesCortero = getDeduccionesCortero(corteroId);
    
    const deduccionesMap: Record<number, number> = {};
    deduccionesCortero.forEach(d => {
      deduccionesMap[d.vendedor_id] = d.monto;
    });
    
    setEditingCortero(corteroId);
    setEditValues({
      salario: cortero?.salario,
      deducciones: deduccionesMap
    });
  }, [corteros, getDeduccionesCortero]);

  // Guardar edición
  const saveEditing = useCallback(() => {
    if (!editingCortero || !editValues.salario) return;

    // Actualizar salario
    updateCorteroSalario(editingCortero, editValues.salario);
    
    // Actualizar deducciones
    if (editValues.deducciones) {
      Object.entries(editValues.deducciones).forEach(([vendedorId, monto]) => {
        if (monto > 0) {
          updateDeduccion(editingCortero, parseInt(vendedorId), monto);
        } else {
          deleteDeduccion(editingCortero, parseInt(vendedorId));
        }
      });
    }

    // Recargar datos
    setCorteros(getCorteros());
    setDeducciones(getDeducciones());
    
    setEditingCortero(null);
    setEditValues({});
    setSuccess('Cambios guardados correctamente.');
    setTimeout(() => setSuccess(null), 3000);
  }, [editingCortero, editValues]);

  // Eliminar deducción
  const handleDeleteDeduccion = useCallback((corteroId: string, vendedorId: number) => {
    deleteDeduccion(corteroId, vendedorId);
    setDeducciones(getDeducciones());
    setSuccess('Deducción eliminada.');
    setTimeout(() => setSuccess(null), 3000);
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-foreground">Exportar y Editar</h2>
          <p className="mt-1 text-muted-foreground">
            Backup de datos, importación y edición manual
          </p>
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

        <Tabs defaultValue="backup" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="backup">Backup</TabsTrigger>
            <TabsTrigger value="masivo">Actualización Masiva</TabsTrigger>
            <TabsTrigger value="editar">Editar Manual</TabsTrigger>
          </TabsList>

          {/* Tab: Backup */}
          <TabsContent value="backup">
            <div className="grid gap-6 md:grid-cols-2">
              <Card className="border-border bg-card">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-card-foreground">
                    <Download className="h-5 w-5 text-primary" />
                    Exportar Backup
                  </CardTitle>
                  <CardDescription>
                    Descargar copia de seguridad completa en JSON
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-lg bg-secondary p-4">
                    <h4 className="mb-2 text-sm font-medium text-foreground">Contenido del backup:</h4>
                    <ul className="space-y-1 text-xs text-muted-foreground">
                      <li>- {corteros.length} corteros</li>
                      <li>- {vendedores.length} vendedores</li>
                      <li>- {deducciones.length} deducciones</li>
                    </ul>
                  </div>
                  <Button onClick={handleExportJSON} className="w-full">
                    <FileJson className="mr-2 h-4 w-4" />
                    Exportar JSON
                  </Button>
                </CardContent>
              </Card>

              <Card className="border-border bg-card">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-card-foreground">
                    <Upload className="h-5 w-5 text-primary" />
                    Importar Backup
                  </CardTitle>
                  <CardDescription>
                    Restaurar datos desde un archivo JSON
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="relative flex min-h-[120px] flex-col items-center justify-center rounded-lg border-2 border-dashed border-border hover:border-primary/50">
                    <input
                      type="file"
                      accept=".json"
                      onChange={handleImportJSON}
                      className="absolute inset-0 cursor-pointer opacity-0"
                    />
                    <FileJson className="mb-2 h-8 w-8 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">
                      Arrastra o selecciona un archivo JSON
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Tab: Actualización Masiva */}
          <TabsContent value="masivo">
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-card-foreground">
                  <FileSpreadsheet className="h-5 w-5 text-primary" />
                  Actualización Masiva de Salarios
                </CardTitle>
                <CardDescription>
                  Carga un JSON de respaldo y un nuevo Excel para actualizar salarios manteniendo deducciones
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid gap-6 md:grid-cols-2">
                  {/* Paso 1: Cargar JSON */}
                  <div className={`rounded-lg border-2 p-4 ${jsonBackup ? 'border-primary bg-primary/5' : 'border-border'}`}>
                    <div className="mb-2 flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                        1
                      </span>
                      <h4 className="font-medium text-foreground">Cargar JSON de Respaldo</h4>
                    </div>
                    {jsonBackup ? (
                      <div className="space-y-2">
                        <Alert className="border-primary bg-primary/10">
                          <CheckCircle2 className="h-4 w-4 text-primary" />
                          <AlertDescription className="text-primary">
                            {jsonBackup.corteros.length} corteros cargados
                          </AlertDescription>
                        </Alert>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => setJsonBackup(null)}
                        >
                          Cambiar archivo
                        </Button>
                      </div>
                    ) : (
                      <div className="relative flex min-h-[80px] flex-col items-center justify-center rounded-lg border-2 border-dashed border-border hover:border-primary/50">
                        <input
                          type="file"
                          accept=".json"
                          onChange={handleLoadBackupJSON}
                          className="absolute inset-0 cursor-pointer opacity-0"
                        />
                        <p className="text-sm text-muted-foreground">
                          Seleccionar JSON
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Paso 2: Cargar Excel */}
                  <div className={`rounded-lg border-2 p-4 ${!jsonBackup ? 'opacity-50' : 'border-border'}`}>
                    <div className="mb-2 flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-secondary text-xs font-bold text-secondary-foreground">
                        2
                      </span>
                      <h4 className="font-medium text-foreground">Cargar Nuevo Excel</h4>
                    </div>
                    <div className={`relative flex min-h-[80px] flex-col items-center justify-center rounded-lg border-2 border-dashed ${jsonBackup ? 'border-border hover:border-primary/50' : 'border-border'}`}>
                      <input
                        type="file"
                        accept=".xlsx,.xls"
                        onChange={handleLoadNewExcel}
                        disabled={!jsonBackup}
                        className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
                      />
                      <p className="text-sm text-muted-foreground">
                        {jsonBackup ? 'Seleccionar Excel' : 'Primero carga el JSON'}
                      </p>
                    </div>
                  </div>
                </div>

                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Este proceso actualiza los salarios de los corteros existentes basándose en el nombre. 
                    Las deducciones se mantienen del archivo JSON.
                  </AlertDescription>
                </Alert>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab: Editar Manual */}
          <TabsContent value="editar">
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-card-foreground">
                  <Edit3 className="h-5 w-5 text-primary" />
                  Edición Manual
                </CardTitle>
                <CardDescription>
                  Busca y edita salarios o deducciones individualmente
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Búsqueda y filtros */}
                <div className="flex flex-col gap-4 sm:flex-row">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Buscar cortero..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                  <Select value={filtroVendedor} onValueChange={setFiltroVendedor}>
                    <SelectTrigger className="w-full sm:w-[200px]">
                      <SelectValue placeholder="Filtrar por vendedor" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos los vendedores</SelectItem>
                      {vendedores.map(v => (
                        <SelectItem key={v.id} value={v.id.toString()}>{v.nombre}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Lista de corteros */}
                <div className="max-h-[500px] overflow-auto rounded-lg border border-border">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-secondary">
                      <tr>
                        <th className="px-4 py-2 text-left font-medium text-foreground">Cortero</th>
                        <th className="px-4 py-2 text-right font-medium text-foreground">Salario</th>
                        <th className="px-4 py-2 text-left font-medium text-foreground">Deducciones</th>
                        <th className="px-4 py-2 text-center font-medium text-foreground">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {corterosFiltrados.map((cortero) => {
                        const deduccionesCortero = getDeduccionesCortero(cortero.id);
                        const isEditing = editingCortero === cortero.id;
                        
                        // Filtrar por vendedor si está activo
                        if (filtroVendedor !== 'all') {
                          const tieneDeduccionVendedor = deduccionesCortero.some(
                            d => d.vendedor_id === parseInt(filtroVendedor)
                          );
                          if (!tieneDeduccionVendedor) return null;
                        }

                        return (
                          <tr key={cortero.id} className="border-t border-border">
                            <td className="px-4 py-2">
                              <div className="font-medium text-foreground">{cortero.cortero}</div>
                              <div className="text-xs text-muted-foreground">
                                {cortero.frente} - {cortero.super}
                              </div>
                            </td>
                            <td className="px-4 py-2 text-right">
                              {isEditing ? (
                                <Input
                                  type="number"
                                  value={editValues.salario || ''}
                                  onChange={(e) => setEditValues(prev => ({
                                    ...prev,
                                    salario: parseFloat(e.target.value) || 0
                                  }))}
                                  className="w-28 text-right"
                                />
                              ) : (
                                <span className="font-medium text-foreground">
                                  L {cortero.salario.toLocaleString()}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-2">
                              <div className="flex flex-wrap gap-1">
                                {deduccionesCortero.map((d) => {
                                  const vendedor = vendedores.find(v => v.id === d.vendedor_id);
                                  return (
                                    <div 
                                      key={d.vendedor_id}
                                      className="flex items-center gap-1 rounded bg-destructive/10 px-2 py-0.5"
                                    >
                                      {isEditing ? (
                                        <>
                                          <span className="text-xs text-muted-foreground">
                                            {vendedor?.nombre}:
                                          </span>
                                          <Input
                                            type="number"
                                            value={editValues.deducciones?.[d.vendedor_id] || ''}
                                            onChange={(e) => setEditValues(prev => ({
                                              ...prev,
                                              deducciones: {
                                                ...prev.deducciones,
                                                [d.vendedor_id]: parseFloat(e.target.value) || 0
                                              }
                                            }))}
                                            className="h-6 w-20 text-right text-xs"
                                          />
                                        </>
                                      ) : (
                                        <>
                                          <span className="text-xs text-destructive">
                                            {vendedor?.nombre}: L{d.monto}
                                          </span>
                                          <button
                                            onClick={() => handleDeleteDeduccion(cortero.id, d.vendedor_id)}
                                            className="ml-1 text-destructive hover:text-destructive/70"
                                          >
                                            <Trash2 className="h-3 w-3" />
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  );
                                })}
                                {deduccionesCortero.length === 0 && (
                                  <span className="text-xs text-muted-foreground">Sin deducciones</span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-2 text-center">
                              {isEditing ? (
                                <div className="flex justify-center gap-1">
                                  <Button 
                                    size="sm" 
                                    onClick={saveEditing}
                                    className="h-7 px-2"
                                  >
                                    <Save className="h-3 w-3" />
                                  </Button>
                                  <Button 
                                    size="sm" 
                                    variant="outline"
                                    onClick={() => {
                                      setEditingCortero(null);
                                      setEditValues({});
                                    }}
                                    className="h-7 px-2"
                                  >
                                    Cancelar
                                  </Button>
                                </div>
                              ) : (
                                <Button 
                                  size="sm" 
                                  variant="ghost"
                                  onClick={() => startEditing(cortero.id)}
                                >
                                  <Edit3 className="h-4 w-4" />
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
