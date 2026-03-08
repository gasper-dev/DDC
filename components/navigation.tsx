'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { 
  Users, 
  Upload, 
  FileSpreadsheet, 
  FileText, 
  Banknote, 
  Download,
  Settings
} from 'lucide-react';

const navItems = [
  { href: '/', label: 'Carga de Datos', icon: Upload },
  { href: '/deducciones', label: 'Deducciones', icon: FileSpreadsheet },
  { href: '/boletas', label: 'Boletas PDF', icon: FileText },
  { href: '/desglose', label: 'Desglose Efectivo', icon: Banknote },
  { href: '/exportar', label: 'Exportar/Editar', icon: Download },
  { href: '/configuracion', label: 'Vendedores', icon: Settings },
];

export function Navigation() {
  const pathname = usePathname();

  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto max-w-7xl px-4">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <Users className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-foreground">DDC</h1>
              <p className="text-xs text-muted-foreground">Deducciones a Corteros</p>
            </div>
          </div>
          
          <nav className="flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span className="hidden lg:inline">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}
