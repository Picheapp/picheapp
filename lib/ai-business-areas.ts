/** Servicios de Pichea AI Business. Los usan la página, sus datos estructurados y /ai-business/llms.txt. */
export const areas = [
  {
    id: 'mercadeo', name: 'AI Marketing', label: 'Mercadeo', color: '#ae3097',
    icon: 'M3 9h4l12-5v16L7 15H3zM7 9v6l2 6h4l-2-4M22 10v4',
    summary: 'Contenido, edición de videos y publicaciones programadas para tus redes.',
    example: '¿Lanzas un producto? Preparamos los artes, editamos los reels y dejamos la campaña lista para publicar en las fechas que apruebes.',
    features: ['Calendario de contenido y textos para redes', 'Diseño de artes y edición de videos verticales', 'Programación de publicaciones en Instagram y Facebook'],
  },
  {
    id: 'ads', name: 'Ads', label: 'Publicidad digital', color: '#135ce3',
    icon: 'M3 20h18M5 16v-4m6 4V9m6 7v-3M3 8l6-5 5 4 7-5m-5 0h5v5',
    summary: 'Anuncios en Google, Instagram y Facebook para recibir llamadas y mensajes.',
    example: 'Si ofreces servicios a domicilio, dirigimos los anuncios a los pueblos que atiendes y medimos qué campañas generan solicitudes de cotización.',
    features: ['Google Ads y Meta Ads', 'Segmentación por zona y servicio', 'Seguimiento del costo por contacto. La pauta se cotiza aparte.'],
  },
  {
    id: 'office', name: 'Virtual Office', label: 'Atención al cliente', color: '#6243e9',
    icon: 'M3 13v-2a9 9 0 0 1 18 0v6a4 4 0 0 1-4 4h-5M3 12h4v6H5a2 2 0 0 1-2-2zm18 0h-4v6h3',
    summary: 'Asistentes virtuales para atender mensajes, filtrar consultas y coordinar citas.',
    example: 'Mientras atiendes a un cliente, tu asistente le pregunta al próximo qué necesita, guarda sus datos y le ofrece los horarios disponibles.',
    features: ['Recepción virtual y bots de WhatsApp', 'Agenda, confirmaciones y recordatorios', 'Consultas complejas dirigidas a tu equipo'],
  },
  {
    id: 'administracion', name: 'Administración', label: 'Automatización', color: '#cc531b',
    icon: 'M3 3h7v6H3zm11 12h7v6h-7zM7 9v7a2 2 0 0 0 2 2h5m-3-3 3 3-3 3M14 6h7m-3-3 3 3-3 3',
    summary: 'Conecta formularios, cotizaciones y tareas con las herramientas que ya usas.',
    example: 'Cuando alguien pide una cotización, el flujo registra al contacto, asigna la solicitud a un vendedor y le recuerda dar seguimiento.',
    features: ['Automatización independiente o integrada a Virtual Office', 'Conexión de bots, formularios y CRM', 'Flujos para cotizaciones, facturas y avisos internos'],
  },
  {
    id: 'vision', name: 'AI Vision', label: 'Mesa Vision', color: '#06738f',
    icon: 'M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M4 12q8-10 16 0-8 10-16 0M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
    summary: 'Mesa Vision detecta qué mesas están ocupadas y cuánto tiempo llevan en uso.',
    example: 'En plena hora de almuerzo, el anfitrión consulta la ocupación del salón y el tiempo por mesa para orientar a los clientes que esperan.',
    features: ['Detección de mesas mediante cámaras', 'Tiempo de ocupación y rotación de mesas', 'Evaluación del salón, las cámaras y la instalación'],
  },
  {
    id: 'commerce', name: 'AI Commerce', label: 'Digital Cards y web', color: '#ec4246',
    icon: 'M4 8h16l1 13H3zM8 10V7a4 4 0 0 1 8 0v3',
    summary: 'Tarjetas digitales, páginas web y tiendas con reservas y pagos en línea.',
    example: 'Con un escaneo de tu Digital Card, tus clientes pueden guardar tu contacto, ver tus servicios y reservar desde el celular.',
    features: ['Digital Cards con QR, Apple Wallet y Google Wallet', 'Páginas web, menús y tiendas en línea', 'Reservaciones, formularios y enlaces de pago'],
  },
  {
    id: 'comando', name: 'Command Center', label: 'Análisis de negocio', color: '#3044c0',
    icon: 'M3 3h7v10H3zm11 0h7v6h-7zM3 17h7v4H3zm11-4h7v8h-7z',
    summary: 'Ventas, campañas y tareas en un panel que también puedes contratar por separado.',
    example: 'Empieza el día viendo cuántas consultas entraron, cuántas terminaron en citas y qué oportunidades todavía necesitan seguimiento.',
    features: ['Panel independiente con tus indicadores', 'Integración de fuentes de datos compatibles', 'Reportes de ventas, tareas y resultados de campañas'],
  },
  {
    id: 'academy', name: 'AI Academy', label: 'Clases de IA', color: '#803cc7',
    icon: 'M2 9l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v7',
    summary: 'Clases prácticas de inteligencia artificial y talleres para tu equipo.',
    example: 'Trae una tarea que repites todas las semanas. En el taller practicamos cómo convertirla en un proceso que tu equipo pueda reutilizar.',
    features: ['Clases para empresarios y profesionales', 'Creación de contenido, videos y anuncios con IA', 'Talleres corporativos de asistentes y automatización'],
  },
] as const;
