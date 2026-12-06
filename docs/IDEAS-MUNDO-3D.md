# Ideas para el mundo 3D: "La cordillera neuronal"

Ideas para llenar el espacio vacío del mapa y darle más vida, con una identidad propia: **la era de la IA**. Bruno Simon es la inspiración en la sensación de "jugar" con un portafolio, pero el nuestro no copia su estilo (pista de carreras, isla caricaturesca). El nuestro es una cordillera nocturna, tecnológica, donde los datos fluyen como ríos y la IA está en todas partes.

Estado actual: las 6 fases están hechas (terreno, robot y rover, barreras, terminales, ríos de datos, constelaciones, bloom, sonido, pantalla de carga, mapa). Esto es lo que podría venir después.

---

## 1. La voz del robot 🔊

El robot habla en momentos clave, con subtítulos en pantalla (para quien tenga el sonido apagado o no oiga bien).

**Frases propuestas (ES / EN):**

| Momento | Español | English |
| --- | --- | --- |
| Al pulsar "Explorar" | "Bienvenido a mi portafolio. Soy tu guía. Sigue el camino de luz." | "Welcome to my portfolio. I'm your guide. Follow the path of light." |
| Primera barrera cerca | "Una barrera. Acércate y se abrirá." | "A barrier. Get closer and it will open." |
| Barrera disuelta | "Zona desbloqueada. Hay algo nuevo por descubrir." | "Zone unlocked. Something new to discover." |
| Abrir una terminal | "Aquí está uno de mis proyectos." | "Here's one of my projects." |
| Mitad de constelaciones | "Ya encendiste la mitad del cielo." | "You've lit half the sky." |
| Las 11 constelaciones | "Lo recorriste todo. ¿Hablamos? La torre de contacto está abierta." | "You've seen it all. Shall we talk? The contact tower is open." |
| Quieto 30 segundos | "¿Perdido? Pulsa M para ver el mapa." | "Lost? Press M to see the map." |
| Llega a Orion | "Orion. El lenguaje que construí desde cero." | "Orion. The language I built from scratch." |

**Tres formas de hacerlo:**

1. **Voz del navegador (Web Speech API).** Gratis y sin archivos, pero la voz cambia según el navegador y el sistema, y a veces suena mal en español.
2. **Audios pregenerados con una voz de IA (recomendado).** Se generan una vez con un servicio de texto a voz (con una voz algo robótica), se guardan como `.mp3` cortos y se reproducen con Howler, que ya está instalado. Suena igual en todos lados y pesa poco (unos 15 audios de 2–4 s).
3. **Voz sintetizada "de robot".** Se le aplica un efecto (vocoder) a los audios del punto 2 para que suene a máquina. Le da personalidad.

Detalles: respetar el botón de silencio, no repetir una frase ya dicha, y que las frases no tapen los sonidos de barreras y terminales.

---

## 2. El lago de datos 🌊

Juego de palabras con *data lake*: los ríos de datos del camino desembocan en un lago.

- **Dónde:** un ensanche del valle, cerca del pueblo o entre Educación y SmartRemote, aplanando una zona del terreno.
- **Cómo se ve:** agua oscura que refleja las estrellas y las constelaciones, con ondas suaves y bordes que brillan en cyan.
- **Vida:** "peces de datos", pequeñas partículas luminosas que nadan en bancos y se apartan cuando el robot se acerca a la orilla.
- **De día:** agua azul clara con reflejos del sol.
- **Extra:** un muelle con una terminal que muestra estadísticas (líneas de código, commits del año, proyectos lanzados).

---

## 3. El núcleo de IA 🧠

El monumento central del mundo: una **red neuronal gigante** flotando sobre una plaza.

- Nodos (esferas) conectados por "sinapsis" (líneas) en capas, como el diagrama de una red neuronal.
- Al pasar cerca, un pulso de luz recorre la red de la entrada a la salida, como si "pensara".
- Cada vez que el visitante enciende una constelación, se ilumina una capa más.
- Al completar las 11, la red entera brilla y lanza un haz de luz al cielo, hacia la constelación de Orion.

**Los robots del núcleo (3 a 5 robots que interactúan):** la red neuronal no está sola; un pequeño equipo de robots la "entrena" y la cuida. Cada uno tiene un rol y se nota a simple vista:

| Robot | Qué hace |
| --- | --- |
| **La entrenadora** | Camina entre los nodos de la capa de entrada y les "sube" orbes de datos; cada orbe que entrega hace viajar un pulso por la red. |
| **El ingeniero** | Flota con un dron-brazo y repara una sinapsis que chispea; cuando termina, la línea se enciende. |
| **Los dos ayudantes** | Se pasan un orbe de datos entre ellos (como un balón), lo lanzan a la red y celebran cuando el pulso llega a la salida. |
| **El analista** | Mira un holograma con gráficos (la "pérdida" bajando, como al entrenar un modelo) y de vez en cuando asiente o se rasca la antena. |

- **Interacción con el visitante:** cuando el robot del jugador se acerca, todos se giran a mirarlo y uno lo saluda; si te quedas cerca, aparece una burbuja de diálogo con una frase ("Estamos entrenando un modelo nuevo", "¿Ya encendiste las constelaciones?").
- **Reaccionan al progreso:** con cada constelación encendida trabajan más rápido; con las 11, dejan todo y hacen una pequeña celebración (saltos y luces).
- **Técnico:** son variaciones del robot NPC que ya existe (`props/Npcs.tsx`) con colores y accesorios distintos, y una "rutina" de pasos (ir a un punto, esperar, animar, volver), sin física pesada.

**Versión ambiciosa: "Pregúntale al robot".** Una terminal donde el visitante escribe una pregunta ("¿qué tecnologías usa Angel?", "¿qué es Blake?") y responde un modelo de IA con la información del portafolio. Necesita:

- Un endpoint en `server.js` que llame a la API del modelo, con la clave en variables de entorno (nunca en el código).
- Límite de uso por visitante (ya existe `express-rate-limit`) para controlar el costo.
- Que solo responda sobre el portafolio y no sobre cualquier tema.

---

## 4. La zona de pasatiempos 🎮⚽

Cada pasatiempo es un lugar pequeño e interactivo, no solo un letrero.

| Pasatiempo | Idea en el mundo |
| --- | --- |
| ⚽ **Fútbol** | Una mini cancha con un balón con física real. El robot o el rover lo empujan, y si entra al arco suena un gol y un marcador lo cuenta. |
| 🎮 **Videojuegos** | Una máquina arcade holográfica. Al acercarte, una pantalla flotante muestra un minijuego retro sencillo (estilo Snake o Pong), jugable con las mismas teclas. |
| 🤖 **Modelos de IA** | Un "museo de modelos": pedestales con hologramas de los modelos que usas, cada uno con una frase de para qué lo usaste. |
| 💻 **Open source** | El **jardín de commits**: tu gráfico de contribuciones de GitHub convertido en un campo de bloques 3D que crecen según la actividad de cada día, con datos reales de la API de GitHub. |
| 🚀 **Diseño de lenguajes** | Un monolito de Orion con una consola donde el visitante escribe una línea de Orion y ve el resultado (si el playground de Orion lo permite). |
| 📰 **Noticias tech** | Ya existe el cartel LED; se podría agregar una antena que "recibe" titulares y los proyecta en el cielo. |

---

## 5. Descubrir algo nuevo: secretos y coleccionables ✨

Para premiar a quien explore fuera del camino, en las zonas vacías:

- **Fragmentos de datos:** 10 cristales cyan escondidos detrás de montañas, en cuevas y en lugares altos. El HUD cuenta "◆ 3 / 10".
- **Recompensa al juntarlos todos:** se desbloquea una **skin dorada del robot**, o un tercer explorador: **un dron que vuela**, ideal para subir las montañas que el robot no puede.
- **Easter eggs:**
  - Escribir "orion" en cualquier momento cambia el cielo a una lluvia de estrellas.
  - Un robot NPC escondido que cuenta un dato curioso sobre ti.
  - Una cueva con el "primer código" que escribiste.
- **Logros** (opcional): "Explorador" (visitar todo), "Velocista" (llegar a Orion en menos de 2 minutos), "Goleador" (meter 3 goles).

---

## 6. Ambientación de la era de IA (para diferenciarnos de Bruno Simon) 🌃

Elementos que llenan el paisaje y cuentan la historia de "un mundo impulsado por IA":

- **Centro de datos:** un campus de servidores con luces parpadeantes y ventiladores, en una explanada lateral. Puede ser la "fuente" de los ríos de datos.
- **Cristales GPU:** formaciones de cristal violeta y cyan que brotan de las laderas y laten suavemente, como minerales de cómputo.
- **Circuitos en el suelo:** pistas de circuito impreso grabadas en el terreno que se iluminan al pasar, en lugar de la pista de carreras de Bruno.
- **Antena de enlace:** en un pico alto, una antena que envía haces de luz a las constelaciones encendidas.
- **Tren de datos (maglev):** un tren de luz que recorre un riel elevado por el valle, sin frenar al robot.
- **Ciudad holográfica lejana:** una silueta de rascacielos en el horizonte, al fondo del valle, para dar escala.
- **Drones de reparto:** pequeños drones que cruzan el cielo llevando "paquetes de datos" entre el pueblo y el centro de datos.
- **Clima:** de vez en cuando, una "aurora de datos" (como una aurora boreal, pero con patrones de código) cruza el cielo de noche.

---

## 7. Más robots en el mundo 🤖

Hoy hay 6 personajes (un robot que saluda, tres que caminan y dos drones), casi todos en el pueblo. El resto del valle se siente vacío. Propuesta: unos **15 a 20 robots** repartidos por todo el mapa, cada uno con algo que hacer.

**Tipos de robot:**

| Robot | Dónde | Qué hace |
| --- | --- | --- |
| **Caminantes** | Camino principal y senderos | Van y vienen entre zonas; si el explorador se cruza, se apartan y lo saludan. |
| **Exploradores** | Senderos de montaña y mirador | Suben y bajan el zigzag con una mochila; uno en el mirador mira el valle con binoculares. |
| **Guardianes de barrera** | Junto a cada barrera | Vigilan la barrera cerrada; cuando se disuelve, se hacen a un lado y te dejan pasar. |
| **Técnicos** | Junto a terminales y centro de datos | Revisan las consolas, cambian piezas, cargan cajas de datos. |
| **Pescadores de datos** | Orilla del lago | Lanzan una caña de luz y "pescan" peces de datos de vez en cuando. |
| **Futbolistas** | Cancha | Se pasan el balón entre ellos; si llegas, te lo pasan a ti. |
| **Corredores** | Pista del rover | Corren junto al camino y saludan cuando pasa el rover. |
| **Mini robots** | Por todas partes | Pequeños, tipo mascota, que siguen al explorador unos segundos y luego se van. |

**Ideas que les dan vida:**

- **Grupos que conversan:** 2 o 3 robots en una plaza "hablando" con burbujas de íconos (💡, 📊, ⚡) que cambian.
- **Día y noche:** de noche algunos se van a dormir a las casas del pueblo y encienden sus luces; de día salen más.
- **Saludos personalizados:** al acercarte, uno puede decir una frase corta con la voz robótica (sección 1).
- **Variedad:** distintos colores, alturas y accesorios (antenas, cascos, mochilas, linternas) para que no parezcan clones.

**Cuidados técnicos:**

- Reutilizar el robot NPC actual (`props/Npcs.tsx`) con variaciones de color y accesorios, sin modelos nuevos pesados.
- Animarlos solo cuando están cerca de la cámara (los lejanos quedan quietos o no se dibujan), para no bajar los fps.
- En celulares, la mitad de robots (modo de baja calidad).

---

## 8. Más caminos 🛤️

Hoy hay un solo camino recto del pueblo a Orion, y los costados del mapa no se pueden visitar. Una **red de caminos** invita a explorar y conecta las zonas nuevas.

**Tipos de camino:**

| Tipo | Cómo se ve | Para qué sirve |
| --- | --- | --- |
| **Camino principal** (ya existe) | Adoquines con bordes de luz cyan y ríos de datos | La ruta del pueblo a Orion |
| **Senderos** | Más angostos, de piedra suelta, con balizas pequeñas y luz tenue | Llevar del camino principal a cada zona nueva (lago, núcleo, cancha, arcade) |
| **Sendero de montaña en zigzag** | Curvas cerradas subiendo la ladera, con barandas de luz | Subir a un **mirador** en un pico, con una pendiente que el robot sí puede caminar (menos de 41°) |
| **Pista del rover** | Tierra ancha con marcas de neumáticos y rampas | Que el rover tenga su propio recorrido por un valle lateral, con saltos |
| **Puentes** | Pasarelas holográficas | Cruzar el lago de datos y los ríos |

**Ideas que lo hacen especial:**

- **Bifurcaciones con letreros:** en cada cruce, un poste con flechas holográficas ("← Lago de datos · Núcleo de IA →").
- **Caminos que se encienden:** un sendero está apagado hasta que lo pisas por primera vez; al recorrerlo se ilumina y queda marcado en el mapa (vista M) como "explorado".
- **Circuito del lago:** un sendero que rodea el lago completo, con bancas y faroles.
- **Mirador:** al llegar a la cima del zigzag, la cámara hace un plano cinematográfico de todo el valle y el robot dice una frase ("Desde aquí se ve todo lo que he construido").
- **Atajos secretos:** pasos escondidos entre montañas que conectan zonas, para quien explore (y donde pueden esconderse los fragmentos de datos).
- **En el mapa:** los senderos aparecen en la vista de mapa con su estado (por explorar, explorado).

**Cómo se haría (técnico):**

- Generalizar el camino actual para que acepte **varias rutas** (líneas con curvas) en vez de una sola: el terreno se aplana a lo largo de cada una, igual que con el camino principal.
- Reutilizar el material de adoquines del camino, con variantes (más angosto, otra textura) para senderos y pista del rover.
- El pasto ya evita el camino: solo hay que pasarle las nuevas rutas.
- Ampliar la "correa" del rover para que también pueda andar por su pista y no solo por el valle.

---

## 9. Dónde poner cada cosa en el mapa 🗺️

El valle (el camino) ocupa una franja central; a los lados hay mucha montaña vacía. Propuesta de distribución:

```
                    ▲ ORION (cima)
                    │
   Cristales GPU    │    Antena de enlace
        ·           │   ╱ (sendero en zigzag
        · atajo     │  ╱   hasta el mirador)
        ·           │ ╱
   Jardín de ·······┤     Centro de datos
   commits          │ ······ (fuente de los ríos)
                    │
   Núcleo de IA ····┼···· Lago de datos
   (plaza)          │     (circuito alrededor + puente)
                    │
   Cancha de ·······┤···· Arcade + museo
   fútbol           │     de modelos
        ╲           │
         ╲ pista    │
          ╲ del     │
           rover    │
                 PUEBLO (inicio)

   │  camino principal     ···  senderos     ╱╲  zigzag / pista del rover
```

Para cada zona hace falta **aplanar el terreno** (como ya se hace con el camino) y abrir un **sendero** desde el camino principal (sección 8), para que el robot pueda llegar caminando.

---

## 10. Prioridad sugerida 📋

| # | Idea | Impacto | Esfuerzo | Nota |
| --- | --- | --- | --- | --- |
| 1 | Red de caminos (senderos, bifurcaciones, letreros) | Alto | Medio | Base para todas las zonas nuevas |
| 2 | Voz del robot con subtítulos | Alto | Bajo | Le da personalidad enseguida |
| 3 | Lago de datos (con su circuito y puente) | Alto | Medio | Llena espacio y es muy visual |
| 4 | Núcleo de IA con sus 3–5 robots (sin chat) | Alto | Medio | Es el monumento de la "era IA" |
| 4b | Más robots por el mapa (15–20, con roles) | Alto | Medio | Da vida a todo el valle |
| 5 | Sendero en zigzag + mirador | Medio | Medio | Usa las montañas vacías |
| 6 | Pista del rover con rampas | Medio | Medio | Le da sentido al carrito |
| 7 | Cancha de fútbol | Medio | Bajo | La física ya está lista |
| 8 | Fragmentos coleccionables + atajos secretos | Medio | Bajo | Premia explorar los lados vacíos |
| 9 | Ambientación (cristales, centro de datos, tren) | Medio | Medio | Se puede hacer de a poco |
| 10 | Jardín de commits (GitHub real) | Medio | Medio | Datos vivos |
| 11 | Dron volador (tercer explorador) | Alto | Alto | Encaja como premio |
| 12 | "Pregúntale al robot" (chat con IA) | Muy alto | Alto | Necesita backend, costos y moderación |
| 13 | Arcade con minijuego | Medio | Alto | Divertido, pero es casi otro proyecto |

**Fase 7 propuesta:** red de caminos, voz del robot, lago de datos, núcleo de IA con sus robots, y más robots por el mapa.
**Fase 8:** zigzag con mirador, pista del rover, cancha, coleccionables y ambientación.
**Fase 9:** jardín de commits, dron y chat con IA.

---

## 11. Cuidados técnicos ⚙️

- **Rendimiento en celulares:** cada zona nueva debe tener una versión "ligera" (menos partículas, sin reflejos) para el modo de baja calidad, que ya existe en `lib/quality.ts`.
- **Peso de descarga:** preferir geometría generada por código (como hasta ahora) en lugar de modelos 3D pesados, y comprimir los audios de voz.
- **Accesibilidad:** subtítulos para la voz, y que nada importante dependa solo del sonido o solo del color.
- **Contenido real:** los textos y datos deben salir de `src/data` (como las terminales), para que el sitio simple y el 3D digan lo mismo.
