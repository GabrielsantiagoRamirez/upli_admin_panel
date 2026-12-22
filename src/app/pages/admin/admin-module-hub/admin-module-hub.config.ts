export interface AdminHubLink {
  label: string;
  path: string;
  description: string;
}

export interface AdminHubConfig {
  id: string;
  title: string;
  subtitle: string;
  links: AdminHubLink[];
}

export const ADMIN_MODULE_HUBS: Record<string, AdminHubConfig> = {
  movie: {
    id: 'movie',
    title: 'Trans Conecta Movie',
    subtitle: 'Cartelera, cines, funciones y control de admisión.',
    links: [
      { label: 'Películas', path: '/admin/movie/movies', description: 'Catálogo y publicación de películas.' },
      { label: 'Cines y funciones', path: '/admin/movie/cinemas', description: 'Salas, horarios y programación.' },
      { label: 'Escáner admisión', path: '/admin/movie/scanner', description: 'Validación de entradas en taquilla.' },
    ],
  },
  move: {
    id: 'move',
    title: 'Trans Conecta Move',
    subtitle: 'Transporte, conductores y tarifas de la plataforma.',
    links: [
      { label: 'Tarifas', path: '/admin/move/fares', description: 'Precios base y reglas de cobro.' },
      { label: 'Conductores', path: '/admin/move/drivers', description: 'Alta, revisión y estado de conductores.' },
    ],
  },
  platform: {
    id: 'platform',
    title: 'Plataforma',
    subtitle: 'Usuarios, negocios, membresías y comunicaciones globales.',
    links: [
      { label: 'Usuarios', path: '/admin/users', description: 'Cuentas, roles y acceso al ecosistema.' },
      { label: 'Propietarios', path: '/admin/business-owners', description: 'Cuentas de propietarios y comercios asociados.' },
      { label: 'Personal', path: '/admin/staff', description: 'Personal y permisos de los comercios.' },
      { label: 'Negocios', path: '/admin/businesses', description: 'Comercios registrados y su estado.' },
      { label: 'Solicitudes comercios', path: '/admin/business-registrations', description: 'Altas pendientes de revisión.' },
      { label: 'Membresías', path: '/admin/memberships', description: 'Planes y suscripciones de negocios.' },
      { label: 'Notificaciones', path: '/admin/notifications', description: 'Avisos push y mensajes masivos.' },
      { label: 'Fidelización', path: '/admin/loyalty', description: 'Campañas plataforma, misiones y auditoría global.' },
    ],
  },
  moderation: {
    id: 'moderation',
    title: 'Moderación',
    subtitle: 'Aprobaciones, contenido publicado y reseñas.',
    links: [
      { label: 'Aprobaciones', path: '/admin/approvals', description: 'Comercios, contenido y domiciliarios pendientes.' },
      { label: 'Auditoría de contenido', path: '/admin/content-audit', description: 'Historial y estado de publicaciones.' },
      { label: 'Moderación reseñas', path: '/admin/reviews', description: 'Reseñas reportadas o en revisión.' },
      { label: 'Auto-publicaciones', path: '/admin/auto-publications', description: 'Contenido publicado automáticamente.' },
      { label: 'Ads auditoría', path: '/admin/ads', description: 'Anuncios y campañas en revisión.' },
    ],
  },
  marketplace: {
    id: 'marketplace',
    title: 'Marketplace',
    subtitle: 'Promociones, catálogo, descuentos y métricas comerciales.',
    links: [
      { label: 'Promociones', path: '/admin/promotions', description: 'Crear, editar y aprobar promociones v2.' },
      { label: 'Dashboard marketplace', path: '/admin/marketplace', description: 'QR, ID del comercio y visibilidad del comercio.' },
      { label: 'Productos', path: '/admin/products', description: 'Catálogo de productos de negocios.' },
      { label: 'Descuentos', path: '/admin/discounts', description: 'Descuentos y su aprobación.' },
      { label: 'Bonos', path: '/admin/bonuses', description: 'Bonificaciones y beneficios.' },
      { label: 'Favoritos', path: '/admin/favorite-stats', description: 'Estadísticas de favoritos por comercio.' },
      { label: 'Fidelización', path: '/admin/loyalty', description: 'Programa de lealtad del comercio (cashback, campañas, caja).' },
    ],
  },
  commerce: {
    id: 'commerce',
    title: 'Comercio y eventos',
    subtitle: 'Servicios, eventos, tickets y reservas.',
    links: [
      { label: 'Servicios', path: '/admin/services', description: 'Servicios ofrecidos por comercios.' },
      { label: 'Eventos', path: '/admin/events', description: 'Eventos publicados en la plataforma.' },
      { label: 'Tickets organizador', path: '/admin/organizer-tickets', description: 'Entradas y validación de organizadores.' },
      { label: 'Reservas', path: '/admin/bookings', description: 'Reservas activas e historial.' },
    ],
  },
  finances: {
    id: 'finances',
    title: 'Finanzas',
    subtitle: 'Pagos, monetización, recibos e historial económico.',
    links: [
      { label: 'Trans Conecta Pay', path: '/admin/trans-conecta-pay', description: 'Consulta de movimientos por referencia en Chile.' },
      { label: 'Pagos', path: '/admin/payments', description: 'Transacciones y cobros de la plataforma.' },
      { label: 'Links / QR de cobro', path: '/admin/payment-links', description: 'Motor wallet: QR, link y PIN de cobro.' },
      { label: 'Fondos Mercado Pago', path: '/admin/mercadopago-funds', description: 'Resumen MP por país, solicitante y saldo plataforma.' },
      { label: 'Kids pagos', path: '/admin/kids-payments', description: 'Pagos del módulo Kids.' },
      { label: 'Family Payments', path: '/admin/family-payments', description: 'Pagos familiares y cuentas vinculadas.' },
      { label: 'Payment Intents', path: '/admin/payment-intents', description: 'Intenciones de pago pendientes o fallidas.' },
      { label: 'Monetización', path: '/admin/monetization', description: 'Ingresos, planes pagos y métricas.' },
      { label: 'Comisiones productos', path: '/admin/product-commissions', description: 'Comisiones por venta de productos.' },
      { label: 'Auditoría financiera', path: '/admin/financial-audit', description: 'Trazabilidad de movimientos económicos.' },
      { label: 'Recibos globales', path: '/admin/receipts', description: 'Comprobantes emitidos en la plataforma.' },
      { label: 'Historial financiero', path: '/admin/financial-history', description: 'Línea de tiempo de operaciones.' },
      { label: 'Paga por mí', path: '/admin/pay-for-me', description: 'Solicitudes de pago delegado.' },
      { label: 'Aprobaciones pago', path: '/admin/payment-approvals', description: 'Pagos que requieren revisión manual.' },
    ],
  },
  operations: {
    id: 'operations',
    title: 'Operaciones',
    subtitle: 'Delivery, envíos, chat, QR y módulos operativos.',
    links: [
      { label: 'Domiciliarios', path: '/admin/delivery', description: 'Repartidores y pedidos en curso.' },
      { label: 'Config. delivery', path: '/admin/delivery-config', description: 'Parámetros globales de domicilios.' },
      { label: 'Vakuply', path: '/admin/vakupli', description: 'Gestión del módulo Vakuply.' },
      { label: 'Envíos seguros', path: '/admin/secure-shipments', description: 'Envíos, disputas y auditoría.' },
      { label: 'Chat familiar', path: '/admin/family-chat', description: 'Conversaciones familiares.' },
      { label: 'Disputas de envíos', path: '/admin/secure-shipments/disputes', description: 'Revisión de incidencias en envíos seguros.' },
      { label: 'Auditoría de envíos', path: '/admin/secure-shipments/audit', description: 'Seguimiento de operaciones y cambios.' },
      { label: 'Chat', path: '/admin/chat', description: 'Conversaciones y soporte.' },
      { label: 'Botones chat', path: '/admin/chat-buttons', description: 'Accesos rápidos configurables en chat.' },
      { label: 'No financieros', path: '/admin/non-financial', description: 'Cupones, beneficios y módulos sin cobro.' },
      { label: 'Escanear QR', path: '/admin/qr-scanner', description: 'Lector universal de códigos QR.' },
      { label: 'Generar QR', path: '/admin/qr-generator', description: 'Creación de QR para operaciones.' },
    ],
  },
  audit: {
    id: 'audit',
    title: 'Auditoría',
    subtitle: 'Registro de actividad y trazabilidad del sistema.',
    links: [
      { label: 'Auditoría general', path: '/admin/audit', description: 'Log de acciones administrativas.' },
      { label: 'Auditoría financiera', path: '/admin/financial-audit', description: 'Movimientos económicos auditados.' },
    ],
  },
};

/** Tarjetas del índice en Inicio (dashboard superadmin). */
export const SUPERADMIN_NAV_HUBS: Array<{ label: string; path: string; description: string }> = [
  { label: 'Trans Conecta Movie', path: '/admin/hub/movie', description: 'Películas, cines y admisión.' },
  { label: 'Kids QR', path: '/admin/kids/qr-sessions', description: 'Supervisión de sesiones Kids.' },
  { label: 'Trans Conecta Move', path: '/admin/hub/move', description: 'Conductores y tarifas.' },
  { label: 'Plataforma', path: '/admin/hub/platform', description: 'Usuarios, negocios y membresías.' },
  { label: 'Moderación', path: '/admin/hub/moderation', description: 'Aprobaciones y contenido.' },
  { label: 'Marketplace', path: '/admin/hub/marketplace', description: 'Promociones, productos y descuentos.' },
  { label: 'Comercio y eventos', path: '/admin/hub/commerce', description: 'Servicios, eventos y reservas.' },
  { label: 'Finanzas', path: '/admin/hub/finances', description: 'Pagos, recibos e ingresos.' },
  { label: 'Operaciones', path: '/admin/hub/operations', description: 'Delivery, envíos, chat y QR.' },
  { label: 'Auditoría', path: '/admin/hub/audit', description: 'Actividad y trazabilidad.' },
];
