import type { SiteCopy } from './copy.en';

export const COPY_ES = {
  meta: {
    title: 'Despega — lanza tu SaaS en dos idiomas',
    description:
      'Una página de aterrizaje enfocada en conversión para productos SaaS, bilingüe desde el primer día.',
  },
  demoBanner: {
    body: 'Demo de plantilla. Despega no es un producto real.',
    cta: 'Bravely Templates',
  },
  nav: { features: 'Funciones', pricing: 'Precios', faq: 'Preguntas' },
  auth: {
    signIn: 'Iniciar sesión',
    dashboard: 'Panel',
  },
  hero: {
    eyebrow: 'Para equipos que lanzan en dos mercados',
    title: 'Lanza en español e inglés desde el primer día.',
    subtitle:
      'Deja de mantener dos sitios. Despega usa un solo código para ambos idiomas, con las rutas, los metadatos y la estructura de textos ya resueltos.',
    ctaPrimary: 'Quiero acceso anticipado',
    ctaSecondary: 'Ver precios',
    mockup: {
      label: 'Vista previa del panel del producto: registros mensuales, con un aumento del 24 por ciento',
      domain: 'example.com',
      // Non-breaking space: Spanish puts a space before the percent sign, and a
      // plain one lets the badge wrap onto two lines at narrow widths.
      metric: '+24\u00A0%',
    },
  },
  features: {
    heading: 'Todo lo que un lanzamiento necesita',
    subheading: 'Las piezas que, de otro modo, tendrías que construir dos veces.',
    items: [
      {
        icon: 'globe',
        title: 'Dos idiomas, un despliegue',
        body: 'Rutas y metadatos traducidos, no una cookie de idioma pegada a un sitio en inglés.',
      },
      {
        icon: 'shield',
        title: 'Textos que no se desincronizan',
        body: 'Si falta un texto en español, la compilación falla. Tu segundo idioma siempre queda completo.',
      },
      {
        icon: 'bolt',
        title: 'Rápido por construcción',
        body: 'Salida estática, tipografías propias y ningún framework enviado al navegador.',
      },
      {
        icon: 'inbox',
        title: 'Registro que funciona',
        body: 'Un formulario real conectado al proveedor que ya usas, y que funciona sin JavaScript.',
      },
      {
        icon: 'palette',
        title: 'Cambia la marca en un archivo',
        body: 'Los colores y la tipografía viven en una sola hoja de estilos. Cámbialos sin tocar componentes.',
      },
      {
        icon: 'search',
        title: 'Visible en ambos idiomas',
        body: 'URLs canónicas, alternativas hreflang, mapa del sitio y robots.txt desde tu dominio.',
      },
    ],
  },
  logos: {
    heading: 'Con la confianza de equipos que lanzan en varios países',
    items: [
      { name: 'Northwind', mark: '' },
      { name: 'Meridian', mark: '' },
      { name: 'Atacama', mark: '' },
      { name: 'Solvento', mark: '' },
      { name: 'Cardinal', mark: '' },
    ],
  },
  testimonials: {
    heading: 'Lo que dicen los equipos',
    items: [
      {
        quote:
          'Tuvimos la página en español publicada esa misma tarde. Que la compilación detectara las traducciones faltantes nos evitó lanzar media página.',
        name: 'Elena Ruiz',
        role: 'Directora de Crecimiento',
        company: 'Meridian',
      },
      {
        quote:
          'He comprado muchas plantillas. Esta es la primera en la que no tuve que arrancar una integración de formulario que no quería.',
        name: 'Tom Alderman',
        role: 'Fundador',
        company: 'Northwind',
      },
    ],
  },
  pricing: {
    heading: 'Precios simples',
    subheading: 'Todos los planes incluyen ambos idiomas.',
    monthly: 'Mensual',
    yearly: 'Anual',
    billingToggleLabel: 'Periodo de facturación',
    perMonth: '/mes',
    perYear: '/año',
    savingsBadge: 'meses gratis',
    featuredLabel: 'El más elegido',
  },
  faq: {
    heading: 'Preguntas frecuentes',
    subheading: 'Si la tuya no está aquí, el formulario de registro llega directo a mí.',
  },
  signup: {
    heading: 'Consigue acceso anticipado',
    body: 'Déjame tu correo y te enviaré los detalles del lanzamiento.',
    emailLabel: 'Correo electrónico',
    emailPlaceholder: 'tu@example.com',
    submit: 'Solicitar acceso',
    sending: 'Enviando…',
    errorGeneric: 'Algo salió mal. Inténtalo de nuevo.',
    errorInvalidEmail: 'Escribe un correo electrónico válido.',
  },
  cta: { title: '¿Listo para lanzar en dos idiomas?' },
  thanks: {
    title: 'Ya estás en la lista',
    body: 'Gracias por registrarte. Te escribiré antes del lanzamiento.',
    back: 'Volver al inicio',
  },
  notFound: {
    title: 'Página no encontrada',
    body: 'Ese enlace no lleva a ninguna parte.',
    home: 'Ir al inicio',
  },
  legal: {
    privacyTitle: 'Política de privacidad',
    termsTitle: 'Términos del servicio',
    privacyDescription: 'Cómo este sitio recopila, usa y almacena tu información.',
    termsDescription: 'Las condiciones que se aplican cuando usas este sitio.',
    placeholder:
      'Reemplaza este texto con tu propia política antes de lanzar. Es texto de ejemplo, no asesoría legal.',
  },
  footer: {
    tagline: 'Una plantilla de página de aterrizaje bilingüe.',
    rights: 'Todos los derechos reservados.',
    privacy: 'Privacidad',
    terms: 'Términos',
  },
  a11y: {
    skipToContent: 'Saltar al contenido',
    toggleTheme: 'Alternar modo oscuro',
    switchLanguage: 'View in English',
    primaryNav: 'Principal',
    legalNav: 'Legal',
  },
} satisfies SiteCopy;
