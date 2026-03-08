'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Navigation } from '@/components/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Upload, Download, FileSpreadsheet, AlertCircle, CheckCircle2, Users } from 'lucide-react';
import { parseExcelFile, generateTemplateExcel } from '@/lib/excel-utils';
import { saveCorteros, getVendedores, getCorteros } from '@/lib/store';
import type { Cortero } from '@/lib/types';

export default function CargaDatosPage() {
  const router = useRouter();
  const [dragActive, setDragActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [hasVendedores, setHasVendedores] = useState(false);
  const [corterosLoaded, setCorterosLoaded] = useState<Cortero[]>([]);

  useEffect(() => {
    const vendedores = getVendedores();
    setHasVendedores(vendedores.length > 0);
    const corteros = getCorteros();
    setCorterosLoaded(corteros);
  }, []);

  const handleFile = useCallback(async (file: File) => {
    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      setError('Por favor, sube un archivo Excel (.xlsx o .xls)');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    const result = await parseExcelFile(file);

    if (result.success && result.corteros) {
      saveCorteros(result.corteros);
      setCorterosLoaded(result.corteros);
      setSuccess(`Se cargaron ${result.corteros.length} corteros correctamente.`);
    } else {
      setError(result.error || 'Error desconocido al procesar el archivo.');
    }

    setLoading(false);
  }, []);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  }, [handleFile]);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  }, [handleFile]);

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <main className="mx-auto max-w-4xl px-4 py-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-foreground">Carga de Datos</h2>
          <p className="mt-1 text-muted-foreground">
            Sube el archivo Excel con la información de los corteros
          </p>
        </div>

        {!hasVendedores && (
          <Alert className="mb-6 border-warning bg-warning/10">
            <AlertCircle className="h-4 w-4 text-warning" />
            <AlertDescription className="text-warning">
              Antes de cargar datos, debes configurar los vendedores.{' '}
              <Button 
                variant="link" 
                className="h-auto p-0 text-warning underline"
                onClick={() => router.push('/configuracion')}
              >
                Ir a configuración
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-card-foreground">
                <Upload className="h-5 w-5 text-primary" />
                Subir Archivo
              </CardTitle>
              <CardDescription>
                Arrastra o selecciona un archivo Excel
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                className={`relative flex min-h-[200px] cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed transition-colors ${
                  dragActive
                    ? 'border-primary bg-primary/5'
                    : 'border-border hover:border-primary/50'
                }`}
              >
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleChange}
                  className="absolute inset-0 cursor-pointer opacity-0"
                  disabled={loading}
                />
                <FileSpreadsheet className="mb-4 h-12 w-12 text-muted-foreground" />
                <p className="mb-2 text-sm font-medium text-foreground">
                  {loading ? 'Procesando...' : 'Arrastra tu archivo aquí'}
                </p>
                <p className="text-xs text-muted-foreground">
                  o haz clic para seleccionar
                </p>
              </div>

              {error && (
                <Alert className="mt-4 border-destructive bg-destructive/10">
                  <AlertCircle className="h-4 w-4 text-destructive" />
                  <AlertDescription className="text-destructive">{error}</AlertDescription>
                </Alert>
              )}

              {success && (
                <Alert className="mt-4 border-primary bg-primary/10">
                  <CheckCircle2 className="h-4 w-4 text-primary" />
                  <AlertDescription className="text-primary">{success}</AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-card-foreground">
                <Download className="h-5 w-5 text-primary" />
                Plantilla
              </CardTitle>
              <CardDescription>
                Descarga la plantilla oficial para cargar datos
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="rounded-lg bg-secondary p-4">
                  <h4 className="mb-2 text-sm font-medium text-foreground">
                    Formato requerido:
                  </h4>
                  <ul className="space-y-1 text-xs text-muted-foreground">
                    <li className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                      semana (número)
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                      frente (texto)
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                      super (texto - supervisor)
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                      cortero (texto - nombre)
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                      salario (número)
                    </li>
                  </ul>
                </div>
                <Button 
                  onClick={generateTemplateExcel} 
                  variant="outline" 
                  className="w-full"
                >
                  <Download className="mr-2 h-4 w-4" />
                  Descargar Plantilla Excel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {corterosLoaded.length > 0 && (
          <Card className="mt-6 border-border bg-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-card-foreground">
                <Users className="h-5 w-5 text-primary" />
                Datos Cargados
              </CardTitle>
              <CardDescription>
                Semana {corterosLoaded[0]?.semana} - {corterosLoaded.length} corteros
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="max-h-[300px] overflow-auto rounded-lg border border-border">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-secondary">
                    <tr>
                      <th className="px-4 py-2 text-left font-medium text-foreground">Frente</th>
                      <th className="px-4 py-2 text-left font-medium text-foreground">Supervisor</th>
                      <th className="px-4 py-2 text-left font-medium text-foreground">Cortero</th>
                      <th className="px-4 py-2 text-right font-medium text-foreground">Salario</th>
                    </tr>
                  </thead>
                  <tbody>
                    {corterosLoaded.map((cortero) => (
                      <tr key={cortero.id} className="border-t border-border">
                        <td className="px-4 py-2 text-muted-foreground">{cortero.frente}</td>
                        <td className="px-4 py-2 text-muted-foreground">{cortero.super}</td>
                        <td className="px-4 py-2 text-foreground">{cortero.cortero}</td>
                        <td className="px-4 py-2 text-right font-medium text-primary">
                          L {cortero.salario.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 flex justify-end">
                <Button onClick={() => router.push('/deducciones')}>
                  Continuar a Deducciones
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
