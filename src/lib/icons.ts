// Íconos de línea (viewBox 24, stroke). Trazos basados en Lucide (licencia ISC).
// Las claves de categoría coinciden con categories.icon en la base.

export const icons: Record<string, string[]> = {
  // Tab bar
  inicio: ['M3 10.5 12 3l9 7.5', 'M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5'],
  buscar: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', 'm21 21-4.3-4.3'],
  historial: ['M8 2v4', 'M16 2v4', 'M3 10h18', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z'],
  perfil: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M4 21a8 8 0 0 1 16 0'],

  // Utilidad
  ubicacion: ['M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 0 1 16 0Z', 'M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z'],
  estrella: ['m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1Z'],

  // Categorías
  tijera: [
    'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
    'M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
    'M20 4 8.12 15.88',
    'M14.47 14.48 20 20',
    'M8.12 8.12 12 12',
  ],
  navaja: ['M3 21l8.5-8.5', 'M11.5 12.5 19 5a2.8 2.8 0 0 1 0 4l-5.5 5.5', 'M5 19l-2 2'],
  unas: ['M9 10V6h6v4', 'M12 2v4', 'M8 10h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z'],
  cara: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M8 14s1.5 2 4 2 4-2 4-2', 'M9 9h.01', 'M15 9h.01'],
  camilla: ['M3 13h18', 'M5 13v6', 'M19 13v6', 'M7 9h10a2 2 0 0 1 2 2v2H5v-2a2 2 0 0 1 2-2Z'],
  charla: ['M7.9 20A9 9 0 1 0 4 16.1L2 22Z'],
  salud: [
    'M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z',
    'M3.2 12h6.3l.5-1 2 4.5 2-7 1.5 3.5h5.3',
  ],
  pesa: ['M6 7v10', 'M18 7v10', 'M3 10v4', 'M21 10v4', 'M6 12h12'],
};
