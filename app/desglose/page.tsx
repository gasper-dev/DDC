'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Navigation } from '@/components/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { 
  Banknote, 
  AlertCircle,
  Calculator,
  Printer
} from 'lucide-react';
import { getCorteros, getDeducciones } from '@/lib/store';
import { DENOMINACIONES_LEMPIRA } from '@/lib/types';
import type { Cortero, Deduccion, DesgloseEfectivo } from '@/lib/types';

function calcularDesglose(total: number): DesgloseEfectivo[] {
  let restante = Math.round(total);
  const desglose: DesgloseEfectivo[] = [];

  DENOMINACIONES_LEMPIRA.forEach(denominacion => {
    const cantidad = Math.floor(restante / denominacion);
    if (cantidad > 0) {
      desglose.push({
        denominacion,
        cantidad,
        subtotal: cantidad * denominacion
      });
      restante = restante % denominacion;
    }
  });

  return desglose;
}

export default function DesglosePage() {
  const router = useRouter();
  const [corteros, setCorteros] = useState<Cortero[]>([]);
  const [deducciones, setDeducciones] = useState<Deduccion[]>([]);

  useEffect(() => {
    setCorteros(getCorteros());
    setDeducciones(getDeducciones());
  }, []);

  const { totalNeto, totalSalarios, totalDeducciones, desglose } = useMemo(() => {
    const totalSal = corteros.reduce((sum, c) => sum + c.salario, 0);
    const totalDed = deducciones.reduce((sum, d) => sum + d.monto, 0);
    const neto = totalSal - totalDed;
    
    return {
      totalSalarios: totalSal,
      totalDeducciones: totalDed,
      totalNeto: neto,
      desglose: calcularDesglose(neto)
    };
  }, [corteros, deducciones]);

  const totalBilletes = useMemo(() => {
    return desglose.reduce((sum, d) => sum + d.cantidad, 0);
  }, [desglose]);

  const handlePrint = () => {
    window.print();
  };

  if (corteros.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="mx-auto max-w-4xl px-4 py-8">
          <Alert className="border-warning bg-warning/10">
            <AlertCircle className="h-4 w-4 text-warning" />
            <AlertDescription className="text-warning">
              No hay datos de corteros cargados.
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

      {/* ocultar navegación al imprimir */}
      <div className="print:hidden">
        <Navigation />
      </div>

      <main className="mx-auto max-w-6xl px-4 py-8">

        {/* ocultar header al imprimir */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Desglose de Efectivo</h2>
            <p className="mt-1 text-muted-foreground">
              Semana {corteros[0]?.semana} - Billetes necesarios para la planilla
            </p>
          </div>
          <Button onClick={handlePrint} variant="outline" className="w-full sm:w-auto">
            <Printer className="mr-2 h-4 w-4" />
            Imprimir
          </Button>
        </div>

        {/* ocultar resumen al imprimir */}
        <div className="mb-6 grid gap-4 sm:grid-cols-3 print:hidden">
          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-sm text-muted-foreground">Total Salarios</p>
              <p className="text-2xl font-bold">L {totalSalarios.toLocaleString()}</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-sm text-muted-foreground">Total Deducciones</p>
              <p className="text-2xl font-bold text-destructive">
                -L {totalDeducciones.toLocaleString()}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-sm text-muted-foreground">Total Neto</p>
              <p className="text-3xl font-bold text-primary">
                L {totalNeto.toLocaleString()}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* ESTE ES EL ÚNICO CARD QUE SE IMPRIME */}
        <Card className="mb-6 border-border bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Banknote className="h-5 w-5 text-primary" />
              Desglose de Billetes
            </CardTitle>
            <CardDescription>
              Total de {totalBilletes} billetes necesarios
            </CardDescription>
          </CardHeader>

          <CardContent>

            {/* billetes */}
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {DENOMINACIONES_LEMPIRA.map(denominacion => {
                const item = desglose.find(d => d.denominacion === denominacion);
                const cantidad = item?.cantidad || 0;
                const subtotal = item?.subtotal || 0;

                return (
                  <div key={denominacion} className="rounded-lg border p-4 text-center">
                    <p className="text-lg font-bold">L {denominacion}</p>
                    <p className="text-2xl font-bold">{cantidad}</p>
                    {cantidad > 0 && (
                      <p className="text-sm text-primary">
                        L {subtotal.toLocaleString()}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Tabla resumen */}
            <div className="mt-6 overflow-auto rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead className="bg-secondary">
                  <tr>
                    <th className="px-4 py-2 text-left">Denominación</th>
                    <th className="px-4 py-2 text-right">Cantidad</th>
                    <th className="px-4 py-2 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {desglose.map((item) => (
                    <tr key={item.denominacion} className="border-t">
                      <td className="px-4 py-2 font-medium">
                        L {item.denominacion}
                      </td>
                      <td className="px-4 py-2 text-right">
                        {item.cantidad}
                      </td>
                      <td className="px-4 py-2 text-right font-bold text-primary">
                        L {item.subtotal.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t-2 font-bold">
                    <td className="px-4 py-2">TOTAL</td>
                    <td className="px-4 py-2 text-right">{totalBilletes}</td>
                    <td className="px-4 py-2 text-right text-primary">
                      L {Math.round(totalNeto).toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

          </CardContent>
        </Card>

      </main>
    </div>
  );
}