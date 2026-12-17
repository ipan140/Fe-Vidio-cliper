---
key: languages
question: ¿Puedo agregar un tercer idioma?
order: 1
---

Sí. El mapa de rutas y los módulos de textos están organizados por idioma, así
que agregar uno significa sumarlo a la lista, crear un archivo
`copy.<idioma>.ts` y los pares de markdown correspondientes. La compilación
detecta un archivo faltante o un campo que se desincronizó en esos casos.
Lo que no detecta: `otherLocale()` y el selector de idioma están pensados
para dos idiomas exactamente, y quedan mal en silencio con un tercero hasta
que los rediseñes; revisa la sección "Adding a third language" del README
antes de empezar.
