import { ADMIN_MODULE_HUBS } from './admin-module-hub.config';

export interface AdminHubBackTarget {
  hubPath: string;
  hubTitle: string;
}

/** Resuelve el hub padre de una ruta leaf del superadmin. */
export function resolveAdminHubBack(path: string): AdminHubBackTarget | null {
  const normalized = path.split('?')[0].replace(/\/+$/, '') || '/admin';
  for (const config of Object.values(ADMIN_MODULE_HUBS)) {
    const match = config.links.some(link => {
      const linkPath = link.path.replace(/\/+$/, '');
      return normalized === linkPath || normalized.startsWith(`${linkPath}/`);
    });
    if (match) {
      return { hubPath: `/admin/hub/${config.id}`, hubTitle: config.title };
    }
  }
  return null;
}
