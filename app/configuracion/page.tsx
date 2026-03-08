'use client';

import { useState, useEffect } from 'react';
import { Navigation } from '@/components/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Users, Plus, Trash2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { getVendedores, addVendedor, removeVendedor } from '@/lib/store';
import type { Vendedor } from '@/lib/types';

export default function ConfiguracionPage() {
  const [vendedores, setVendedores] = useState<Vendedor[]>([]);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    setVendedores(getVendedores());
  }, []);

  const handleAddVendedor = () => {
    if (!nuevoNombre.trim()) {
      setError('El nombre del vendedor es requerido.');
      return;
    }

    const exists = vendedores.some(
      (v) => v.nombre.toLowerCase() === nuevoNombre.trim().toLowerCase()
    );

    if (exists) {
      setError('Ya existe un vendedor con ese nombre.');
      return;
    }

    const newVendedor = addVendedor(nuevoNombre.trim());
    setVendedores([...vendedores, newVendedor]);
    setNuevoNombre('');
    setError(null);
    setSuccess(`Vendedor "${newVendedor.nombre}" agregado correctamente.`);
    setTimeout(() => setSuccess(null), 3000);
  };

  const handleRemoveVendedor = (id: number, nombre: string) => {
    if (confirm(`¿Estás seguro de eliminar al vendedor "${nombre}"? También se eliminarán todas sus deducciones.`)) {
      removeVendedor(id);
      setVendedores(vendedores.filter((v) => v.id !== id));
      setSuccess(`Vendedor "${nombre}" eliminado correctamente.`);
      setTimeout(() => setSuccess(null), 3000);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleAddVendedor();
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <main className="mx-auto max-w-2xl px-4 py-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-foreground">Configuración de Vendedores</h2>
          <p className="mt-1 text-muted-foreground">
            Administra la lista de vendedores que pueden aplicar deducciones
          </p>
        </div>

        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-card-foreground">
              <Users className="h-5 w-5 text-primary" />
              Vendedores
            </CardTitle>
            <CardDescription>
              Los vendedores aparecerán en el selector al registrar deducciones
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex gap-2">
              <Input
                placeholder="Nombre del vendedor"
                value={nuevoNombre}
                onChange={(e) => {
                  setNuevoNombre(e.target.value);
                  setError(null);
                }}
                onKeyPress={handleKeyPress}
                className="flex-1"
              />
              <Button onClick={handleAddVendedor}>
                <Plus className="mr-2 h-4 w-4" />
                Agregar
              </Button>
            </div>

            {error && (
              <Alert className="border-destructive bg-destructive/10">
                <AlertCircle className="h-4 w-4 text-destructive" />
                <AlertDescription className="text-destructive">{error}</AlertDescription>
              </Alert>
            )}

            {success && (
              <Alert className="border-primary bg-primary/10">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                <AlertDescription className="text-primary">{success}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              {vendedores.length === 0 ? (
                <div className="rounded-lg bg-secondary px-4 py-8 text-center">
                  <Users className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    No hay vendedores configurados
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Agrega al menos un vendedor para continuar
                  </p>
                </div>
              ) : (
                vendedores.map((vendedor) => (
                  <div
                    key={vendedor.id}
                    className="flex items-center justify-between rounded-lg bg-secondary px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-medium text-primary-foreground">
                        {vendedor.nombre.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-medium text-foreground">{vendedor.nombre}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveVendedor(vendedor.id, vendedor.nombre)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))
              )}
            </div>

            {vendedores.length > 0 && (
              <div className="rounded-lg border border-border bg-background p-4">
                <h4 className="mb-2 text-sm font-medium text-foreground">
                  Resumen
                </h4>
                <p className="text-sm text-muted-foreground">
                  {vendedores.length} vendedor{vendedores.length !== 1 ? 'es' : ''} configurado{vendedores.length !== 1 ? 's' : ''}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
