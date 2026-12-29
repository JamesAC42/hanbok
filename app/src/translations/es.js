import { FREE_WEEKLY } from '../lib/freePlan.js';
export const es = {
    languagePicker: {
        changeNative: 'Cambiar tu idioma nativo:',
        changeLearning: 'Cambiar el idioma que estás aprendiendo:',
        tooltip: 'Toca aquí para cambiar el idioma'
    },
    languages: {
        korean: 'Coreano',
        english: 'Inglés',
        chinese: 'Chino (simplificado)',
        chineseTraditional: 'Chino (tradicional)',
        japanese: 'Japonés',
        spanish: 'Español',
        italian: 'Italiano',
        french: 'Francés',
        german: 'Alemán',
        dutch: 'Holandés',
        russian: 'Ruso',
        turkish: 'Turco'
    },
    dashboard: {
        searchPlaceholder: 'Search (coming soon)',
        openSettings: 'Open settings',
        settingsTitle: 'Settings',
        closeSettings: 'Close settings',
        themeHeading: 'Theme',
        languageHeading: 'Language'
    },
    about: {
        pageTitle: 'Hanbok - Acerca de',
        title: 'Acerca de',
        whatIsHanbok: '¿Qué es hanbok?',
        description: 'Hanbok es una herramienta integral de aprendizaje de idiomas diseñada para ayudarte a entender y dominar oraciones en múltiples idiomas. Hanbok descompone las oraciones en sus partes componentes, proporcionando un análisis detallado de patrones gramaticales, vocabulario y uso para coreano, japonés, chino, español, italiano y francés.',
        screenshotAlt: 'captura de pantalla',
        exampleAnalysis: 'Ejemplo de análisis de oración',
        registeredFeatures: 'Las cuentas registradas tienen acceso a ejemplos de audio de hablantes nativos tanto masculinos como femeninos, ayudándote a perfeccionar tu pronunciación y entender patrones naturales del habla. También proporcionamos notas culturales para darte contexto y una comprensión más profunda del uso del idioma.',
        culturalNotes: 'Notas culturales y variantes para diferentes contextos',
        benefitsDescription: 'Ya seas principiante o estudiante avanzado, nuestra herramienta te ayuda a entender los matices de la gramática, vocabulario y contexto cultural todo en un solo lugar.',
        saveFeature: 'Guarda las oraciones que encuentres interesantes o desafiantes para referencia futura. Pronto, podrás crear mazos de estudio personalizados con las palabras y patrones gramaticales que encuentres, permitiendo un aprendizaje eficiente mediante técnicas de repetición espaciada.',
        upcomingFeatures: 'Próximas Funciones',
        updateHistory: 'Historial de Actualizaciones',
        contactLinks: 'Contacto y Enlaces',
        twitter: {
            label: 'Twitter',
            text: 'Sigue las actualizaciones de desarrollo'
        },
        github: {
            label: 'GitHub',
            text: 'Ver código fuente'
        },
        email: {
            label: 'Email',
            text: 'Preguntas y comentarios'
        },
        discord: {
            label: 'Discord',
            text: 'Únete a nuestra comunidad de Discord'
        },
        updates: [
            {
                date: '2025-03-31',
                content: 'Sitio rediseñado y agregada modalidad "Cómo se dice...".'
            },
            {
                date: '2025-03-23',
                content: 'Añadir programa de tarjetas integrado y exportación de Anki.'
            },
            {
                date: '2025-03-11',
                content: 'Se solucionó el problema con el audio antiguo que no se actualizaba después de que caducaba el enlace.'
            },
            {
                date: '2025-03-10',
                content: 'Se añadió un interruptor para mostrar pronunciación en el análisis de oraciones.'
            },
            {
                date: '2025-03-09',
                content: 'Análisis mejorado para chino, ruso y japonés.'
            },
            {
                date: '2025-03-03',
                content: 'Mejor accesibilidad de teclado.'
            },
            {
                date: '2025-03-01',
                content: 'Añadidos efectos de sonido.'
            },
            {
                date: '2025-02-28',
                content: 'Añadida función de extracción de imágenes.'
            },
            {
                date: '2025-02-26',
                content: 'Se añadió soporte para alemán, holandés, ruso y turco.'
            },
            {
                date: '2025-02-23',
                content: 'Se añadió soporte para japonés, chino, español, italiano y francés.'
            },
            {
                date: '2025-02-20',
                content: 'Se añadió un foro de comentarios para que los usuarios envíen feedback y sugerencias.'
            },
            {
                date: '2025-02-19',
                content: 'Se añadieron relaciones de palabras para usuarios Plus y se solucionaron varios problemas menores.'
            },
            {
                date: '2025-02-16',
                content: 'Lanzamiento inicial beta'
            }
        ],
        upcomingFeaturesList: [
            'Mazos de vocabulario personalizados con aprendizaje de repetición espaciada',
            'Subir o pegar capturas de pantalla de texto para analizar',
            'Escuchar audio de palabras individuales',
            'Ejercicios de gramática interactivos basados en oraciones guardadas',
            'Funciones comunitarias para compartir y discutir oraciones',
            '¡Más idiomas!',
            '¡Más funciones para usuarios premium!'
        ],
        supportedLanguages: 'Idiomas Compatibles',
        languageSupportDescription: 'Hanbok ahora admite varios idiomas, lo que le permite analizar y aprender oraciones en cualquiera de los siguientes idiomas:'
    },
    feedback: {
        pageTitle: 'Hanbok - Comentarios',
        title: 'Foro de Comentarios',
        description: 'Por favor, comparte tus comentarios y sugerencias con nosotros. Valoramos tu opinión y siempre buscamos formas de mejorar nuestro servicio.',
        submitPlaceholder: 'Comparte tus pensamientos o sugerencias...',
        replyPlaceholder: 'Escribe una respuesta...',
        submitButton: 'Enviar Comentario',
        loginPrompt: 'Por favor inicia sesión para compartir tu opinión',
        loading: 'Cargando...',
        emptyState: '¡Aún no hay comentarios. ¡Sé el primero en compartir tus pensamientos!',
        actions: {
            reply: 'Responder',
            delete: 'Eliminar',
            submit: 'Enviar',
            cancel: 'Cancelar',
            previous: 'Anterior',
            next: 'Siguiente'
        },
        pagination: {
            page: 'Página {current} de {total}'
        },
        youBadge: 'Tú',
        errors: {
            loadFailed: 'No se pudieron cargar los comentarios',
            submitFailed: 'No se pudo enviar el comentario. Por favor, inténtalo de nuevo.',
            deleteFailed: 'No se pudo eliminar el comentario'
        }
    },
    profile: {
        pageTitle: 'Hanbok - Perfil',
        title: 'Perfil',
        userInfo: 'Información del Usuario',
        name: 'Nombre',
        email: 'Correo electrónico',
        tier: 'Nivel',
        tierTypes: {
            free: 'Gratis',
            basic: 'Básico',
            plus: 'Plus',
            unknown: 'Desconocido'
        },
        remainingAudioGenerations: 'Generaciones de Audio Restantes',
        remainingImageExtracts: 'Extracciones de Imágenes Restantes',
        extendedTextAnalyses: 'Extended Text Analyses This Week',
        weekSentencesRemaining: 'Análisis de Oraciones Semanales Restantes',
        unlimited: 'Ilimitado',
        maxSavedSentences: 'Máximo de Frases Guardadas',
        maxSavedWords: 'Máximo de palabras guardadas',
        manageSubscription: 'Gestionar suscripción',
        manageSubscriptionLink: 'Haga clic aquí para gestionar su suscripción',
        bonusAlert: {
            title: '¡Obtén 15 Generaciones de Audio Gratis! 🎉',
            description: '¡Comparte tu opinión en nuestra página de feedback y recibe 15 generaciones de audio adicionales como agradecimiento!'
        },
        tierInfo: {
            free: {
                title: "Beneficios de Usuario Gratis",
                description: "Tienes análisis de oraciones, generación de audio, extracción de imágenes y guardado limitados. ¡Actualiza a Básico para obtener análisis y guardado ilimitados!"
            },
            basic: {
                title: 'Beneficios de Usuario Básico',
                description: "Disfruta de análisis y guardado ilimitados. ¡Actualiza a Plus para obtener generación de audio y extracción de imágenes ilimitadas!"
            },
            plus: {
                title: 'Beneficios de Usuario Plus',
                description: '¡Disfruta de análisis de oraciones, generación de audio, extracción de imágenes, guardado y soporte prioritario ilimitados!'
            },
            moreDetails: 'Para más detalles, visita'
        },
        signOut: "Cerrar sesión",
        settings: "Configuración:",
        settingsMoved: "Theme and language settings now live under the settings icon at the top right of the dashboard.",
        themes: {
            theme: "Tema",
            light: "Claro",
            dark: "Oscuro",
            sepia: "Sepia",
            neopolitan: "Napolitano",
            forest: "Bosque",
            wiiu: "WiiU",
            edo: "Edo",
            rocket: "Cohete",
            miku: "Miku",
            frutiger: "Frutiger",
            lizard: "Lagarto",
            sunrise: "Sunrise",
            midnight: "Midnight",
            ocean: "Ocean",
            lavender: "Lavender",
            candy: "Candy",
            citrus: "Citrus",
            slate: "Slate",
            matrix: "Matrix",
            sand: "Sand",
            aurora: "Aurora"
        }
    },
    login: {
        pageTitle: 'Hanbok - Iniciar Sesión',
        title: 'Iniciar Sesión',
        description: 'Inicia sesión con Google para desbloquear funciones poderosas para tu viaje de aprendizaje del coreano. ¿No tienes una cuenta? Se creará una automáticamente.',
        features: {
            save: 'Guarda frases y palabras para revisarlas más tarde',
            flashcards: 'Próximamente: Tarjetas de memoria con repetición espaciada',
            audio: '15 generaciones gratuitas de audio de frases',
            premium: 'Acceso a próximas funciones premium'
        },
        freeAccount: '✨ Cuenta Gratuita',
        secureSignIn: '🔐 Inicio de Sesión Seguro con Google',
        girlImageAlt: 'Ilustración de una chica'
    },
    pricing: {
        pageTitle: 'Hanbok - Precios',
        title: 'Precios',
        upgradeOptions: 'Opciones de Actualización',
        limitedTimeOffer: 'Tiempo Limitado - 50% DE DESCUENTO',
        oneTimePurchase: 'Compra Única',
        monthlySubscriptionBasic: 'Suscripción Mensual - Nivel Básico',
        monthlySubscriptionPlus: 'Suscripción Mensual - Nivel Plus',
        bestValue: 'Mejor Valor',
        perMonth: '/ mes',
        subtitle: 'Elige el plan perfecto para tu aprendizaje de coreano',

        plans: {
            free: 'Gratis',
            basic: 'Básico',
            plus: 'Plus'
        },

        pricing: {
            currency: '$',
            forever: 'para siempre',
            perMonth: 'por mes',
            perMonthBilled: 'por mes, facturado anualmente'
        },
        
        billing: {
            monthly: 'Mensual',
            yearly: 'Anual',
            saveUp: 'Ahorra hasta 42%',
            billedAs: 'Facturado como',
            annually: 'anualmente'
        },

        features: {
            free: {
                analyses: `${FREE_WEEKLY} análisis de oraciones por semana`,
                extendedText: '2 análisis de texto extendido por semana (hasta 1.000 caracteres)',
                conversations: '5 conversaciones gratuitas por mes',
                messages: '5 mensajes por conversación',
                bookmarks: 'Máximo 30 oraciones marcadas',
                flashcards: 'Máximo 60 tarjetas de estudio',
                support: 'Soporte de la comunidad'
            },
            basic: {
                analyses: 'Análisis de oraciones ilimitados',
                extendedText: 'Análisis de texto extendido ilimitados (hasta 5.000 caracteres)',
                conversations: '50 conversaciones por mes',
                messages: '15 mensajes por conversación',
                bookmarks: 'Oraciones marcadas ilimitadas',
                flashcards: 'Tarjetas de estudio ilimitadas',
                support: 'Soporte prioritario'
            },
            plus: {
                everythingInBasic: 'Todo lo del plan Básico',
                extendedText: 'Análisis de texto extendido ilimitados (hasta 20.000 caracteres)',
                imageExtraction: 'Extracción de texto de imágenes ilimitada',
                audioGeneration: 'Generación de audio ilimitada',
                conversations: '200 conversaciones por mes',
                messages: '50 mensajes por conversación',
                support: 'Soporte premium'
            }
        },

        badges: {
            mostPopular: 'Más Popular',
            limitedOffer: 'Oferta Limitada',
            save: 'Ahorra'
        },

        planButtons: {
            getStartedFree: 'Comenzar Gratis'
        },

        oneTime: {
            title: 'Mejora Tu Experiencia',
            subtitle: '¿Necesitas créditos o funciones adicionales? Consíguelos con estas compras únicas.',
            products: {
                extraSentences: {
                    name: 'Oraciones Adicionales',
                    price: '$1',
                    description: '100 análisis de oraciones adicionales'
                },
                basicUpgrade: {
                    name: 'Mejora Básica',
                    price: '$4',
                    description: 'Aumenta los límites diarios: 30→150 oraciones, 60→200 palabras'
                },
                audioPack: {
                    name: 'Paquete de Audio',
                    price: '$6',
                    description: '50 audios adicionales para practicar pronunciación'
                },
                imagePack: {
                    name: 'Paquete de Imágenes',
                    price: '$5',
                    description: '150 extracciones de texto de imágenes para aprender con contenido real'
                }
            }
        },

        support: {
            title: 'Apoya el Proyecto'
        },
        buttons: {
            buyNow: 'Comprar Ahora',
            subscribe: 'Suscribirse'
        },
        donate: {
            text: '— ¡O DONA PARA APOYAR EL SITIO! —'
        }
    },
    success: {
        processing: {
            title: 'Procesando Pago...',
            description: 'Por favor espere mientras confirmamos su pago.'
        },
        completed: {
            title: '¡Gracias!',
            description: 'Su pago fue exitoso y su cuenta ha sido actualizada.',
            viewProfile: 'Ver Perfil',
            startLearning: 'Comenzar a Aprender'
        }
    },
    home: {
        pageTitle: 'Hanbok - Inicio',
        title: 'hanbok',
        subtitle: 'Domina el {language}. Una frase a la vez.',
        description: 'Descompón oraciones coreanas en sus componentes y comprende patrones gramaticales, vocabulario y uso.',
        tryExample: 'O prueba una oración de ejemplo:',
        stats: {
            sentencesAnalyzed: 'Oraciones Analizadas',
            wordsLearned: 'Palabras en Aprendizaje',
            activeUsers: 'Usuarios Aprendiendo Ahora'
        },
        exampleSentences: [
            "¿Qué tiempo hace hoy?",
            "Me gusta mucho estudiar idiomas.",
            "¿A qué hora empieza la película?",
            "Ayer fui al supermercado."
        ],
        about: {
            exampleBreakdown: "Ejemplo de análisis",
            features: "Características",
            breakdownHeader: "Análisis de oraciones y traducción",
            imageToTextHeader: "Reconocimiento de texto en imágenes",
            flashcardsHeader: "Tarjetas de memoria con repetición espaciada",
            whatUsersSayHeader: "Lo que dicen los usuarios",
            callToActionHeader: "¿Listo para acelerar tu aprendizaje de idiomas?",
            callToAction: "Únete a cientos de estudiantes que usan Hanbok para dominar coreano, chino, japonés y más.",
            breakdownParagraph1: "Desglosa oraciones palabra por palabra con explicaciones gramaticales detalladas. Perfecto para entender la estructura de las oraciones y aprender nuevo vocabulario en contexto.",
            breakdownParagraph2: "¿Necesitas decir algo específico? Usa nuestro modo '¿Cómo se dice?' - simplemente ingresa tu oración en español (o tu idioma nativo), especifica el contexto deseado o nivel de formalidad, y te ayudaremos a expresarlo naturalmente. Aprende la manera perfecta de decir las cosas mientras entiendes exactamente cómo funciona la traducción.",
            imageToTextParagraph: "Simplemente sube una imagen que contenga texto, y la extraeremos y analizaremos por ti. Genial para aprender de materiales del mundo real como manga, manhwa, anime, programas de TV, letreros, menús o publicaciones en redes sociales.",
            flashcardsParagraph: "Guarda palabras y frases que quieras recordar. Nuestro sistema inteligente de tarjetas de memoria te ayuda a repasarlas en el momento óptimo para maximizar tu aprendizaje.",
            whatUsersSayParagraph: "Únete a cientos de estudiantes que usan Hanbok para dominar coreano, chino, japonés y más.",
            multiLanguageHeader: "Soporte multilingüe",
            multiLanguageParagraph: "Traduce entre coreano y español, inglés, chino, japonés y más. Nuestra plataforma soporta una amplia gama de idiomas, haciendo fácil aprender cualquier idioma que desees.",
            mobileSupportHeader: "Soporte móvil",
            mobileSupportParagraph: "Hanbok es completamente adaptable y funciona en todos los dispositivos. Ya sea que estés en tu teléfono, tableta o computadora de escritorio, ¡puedes usar Hanbok para aprender!"
        }
    },
    sentenceForm: {
        placeholder: 'Ingrese una oración en {language}...',
        placeholderNative: 'Frase en {language} para traducir...',
        placeholderContext: '(Opcional) Contexto deseado, destinatario, nivel de formalidad, etc.',
        analyze: 'Analizar',
        analyzing: 'Analizando...',
        processing_image: 'Procesando imagen...',
        text_disabled_with_image: 'La entrada de texto está desactivada cuando se sube una imagen.',
        loading: {
            structure: 'Analizando estructura de la oración...',
            grammar: 'Identificando puntos gramaticales...',
            pronunciation: 'Verificando patrones de pronunciación...',
            kimchi: 'Comiendo kimchi...',
            elements: 'Procesando elementos del lenguaje...',
            breakdown: 'Preparando desglose detallado...'
        },
        errors: {
            not_korean: 'Por favor, ingrese una oración usando caracteres coreanos (Hangul).',
            invalid_grammar: 'Esta oración parece tener errores gramaticales.',
            nonsensical: 'Esta entrada no forma una oración coreana con sentido.',
            timeout: 'La solicitud tardó demasiado. Por favor, inténtelo de nuevo.',
            other: 'Hubo un error al analizar su entrada.',
            empty: 'Por favor, ingrese una oración.',
            file_too_large: 'El archivo de imagen es demasiado grande. El tamaño máximo es de 2MB.',
        },
        translateMode: {
            analysis: 'Analizar frase en {language}',
            translate: 'Cómo se dice...',
        },
        mode: "Modo",
        howDoISay: "¿Cómo se dice...?",
        gotASentence: "¿Tienes una frase? Vamos a analizarla.",
    },
    analysis: {
        pageTitle: 'Hanbok - Frase:  ',
        original: 'Original',
        translation: 'Traducción',
        words: 'Palabras',
        synonyms: 'Sinónimos',
        antonyms: 'Antónimos',
        showRelatedWords: 'Mostrar palabras relacionadas',
        hideRelatedWords: 'Ocultar palabras relacionadas',
        wordInfo: {
            function: 'Función',
            notes: 'Notas',
            role: 'El rol de esta palabra en la oración es',
            particles: 'Partículas',
            structure: 'Esta palabra aparece en el ',
            aspect: 'El aspecto de este verbo es ',
            form: 'La forma de esta palabra es ',
            politeness: 'Nivel de cortesía',
            case: 'El caso de esta palabra es ',
            poeticMeaning: 'Significado Poético'
        },
        conjugation: {
            tense: 'Tiempo',
            formality: 'Formalidad',
            steps: 'Pasos de Conjugación',
            person: 'Persona',
            number: 'Número',
            gender: 'Género',
            mood: 'Modo',
            dictionaryForm: 'Forma del diccionario',
            takeOff: 'Quita {ending}',
            stem: 'raíz',
            play: 'Reproducir los pasos',
            pause: 'Pausar'
        },
        hoverExplanation: 'Pase el cursor sobre una palabra para ver la explicación.',
        variants: {
            title: 'Variantes',
            whenToUse: 'Cuándo usar'
        },
        sentenceNotes: {
            title: 'Sobre la Frase',
            formality: 'Formalidad:',
            context: 'Contexto de Ejemplo:'
        },
        saveButton: {
            save: "Guardar frase",
            remove: "Eliminar de guardados"
        },
        settingsButton: {
            title: "Configuración",
            showPronunciations: "Mostrar pronunciaciones",
            playSoundEffects: "Reproducir efectos de sonido"
        },
        grammar: 'Gramática',
        examples: 'Ejemplos',
        askAI: 'Preguntar a la IA',
        askAIHelp: "Pregunta al tutor de IA sobre esta frase",
    },
    limitReached: {
        storageTitle: 'Límite de Almacenamiento Alcanzado',
        plusFeatureTitle: 'Función Plus',
        imageExtractsTitle: 'Límite de Extracción de Imágenes Alcanzado',
        imageExtractsMessage: 'Has usado todas tus extracciones gratuitas de imágenes para este mes. Actualiza tu cuenta para procesar más imágenes o consulta las opciones de precios para comprar más.',
        relatedWordsMessage: 'Ver palabras relacionadas es una función Plus. ¡Actualiza tu cuenta para ver sinónimos, antónimos y expandir tu vocabulario!',
        storageMessage: 'Has alcanzado el número máximo de {type} guardados para tu plan actual.',
        viewPricing: 'Ver Precios',
        maybeLater: 'Quizás Después',
        sentenceAnalysesTitle: 'Límite semanal de análisis de oraciones alcanzado',
        sentenceAnalysesMessage: `Has usado tus ${FREE_WEEKLY} análisis gratuitos de oraciones de esta semana. Obtén análisis ilimitados por $9.99/mes, o compra 100 análisis adicionales por solo $1.`,
        firstFiveUsedTitle: 'Uso de análisis de oraciones semanal',
        firstFiveUsedMessage: 'Has usado 5 de tus 10 análisis gratuitos de oraciones de esta semana. Obtén análisis ilimitados por $4/mes, o compra 100 análisis adicionales por solo $1.',
        fifteenRemainingTitle: 'Actualización de análisis de oraciones semanal',
        fifteenRemainingMessage: 'Te quedan 15 análisis de oraciones esta semana. Obtén análisis ilimitados por $4/mes, o compra 100 análisis adicionales por solo $1.',
        fiveRemainingTitle: 'Alerta de análisis de oraciones semanal',
        fiveRemainingMessage: 'Solo te quedan 5 análisis de oraciones esta semana. Obtén análisis ilimitados por $4/mes, o compra 100 análisis adicionales por solo $1.'
    },
    loginRequired: {
        title: 'Inicio de Sesión Requerido',
        messages: {
            'related-words': {
                main: '¡Crea una cuenta gratuita para acceder a relaciones entre palabras y expandir tu vocabulario!',
                sub: 'Únete a miles de estudiantes que usan Hanbok para mejorar sus habilidades lingüísticas.'
            },
            'audio': {
                main: '¡Crea una cuenta gratuita para generar audio y escuchar la pronunciación nativa!',
                sub: 'Únete a miles de estudiantes que usan Hanbok para mejorar su habla y comprensión auditiva.'
            },
            'image-extracts': {
                main: '¡Crea una cuenta gratuita para extraer texto de imágenes!',
                sub: 'Las cuentas gratuitas obtienen 20 extracciones de imágenes gratuitas para ayudarte a analizar texto de cualquier fuente.'
            },
            'default': {
                main: '¡Crea una cuenta gratuita para empezar a guardar {type} y seguir tu progreso de aprendizaje!',
                sub: 'Únete a miles de estudiantes que usan Hanbok para mejorar sus habilidades lingüísticas.'
            }
        },
        createAccount: 'Crear Cuenta',
        maybeLater: 'Quizás Después'
    },
    audioPlayer: {
        generateAudio: 'Generar Audio',
        generating: 'Generando...',
        playAudio: 'Reproducir Audio',
        speakerImages: {
            female: 'chica',
            male: 'chico'
        },
        loginRequired: {
            title: 'Inicia sesión para generar muestras de audio y escuchar la frase pronunciada por un hablante nativo.',
            cta: 'Crear cuenta gratuita',
        },
        noCredits: {
            title: 'No te quedan créditos de audio.',
            cta: 'Obtener Más',
        }
    },
    saves: {
        title: 'Elementos Guardados',
        sentences: 'Frases',
        words: 'Palabras',
        loading: 'Cargando...',
        noSentences: 'No se encontraron frases guardadas.',
        noWords: 'No se encontraron palabras guardadas.',
        clickBookmark: 'Haz clic en el icono',
        clickAdd: 'Haz clic en el icono',
        toSave: 'para guardar.',
        savedOn: 'Guardado el',
        deleteWord: 'Eliminar palabra',
        prev: 'Anterior',
        next: 'Siguiente',
        pageOf: 'Página {current} de {total}',
        flashcardsComingSoon: '¡Tarjetas de memoria próximamente!',
        fetchError: 'Error al cargar {type} guardados.'
    },
        announcement: {
        new: 'New',
        newFeatures: 'Fresh updates to try now',
        extendedTextTitle: 'Extended Text: analyze more than one sentence',
        extendedTextDesc: 'The Extended Text page now handles paragraphs and multi-sentence passages so you can see context-aware breakdowns in one go.',
        extendedTextFeatures: 'Paste longer inputs to get sentence-by-sentence analysis, an overall summary, key grammar patterns, and vocab highlights together.',
        tryExtendedText: 'Try Extended Text',
        themesTitle: 'Minor update: new themes',
        themesDesc: 'We added more visual themes so you can match Hanbok to your vibe.',
        themesHint: 'Open the settings icon on the dashboard to swap themes anytime.',
        pickTheme: 'Browse themes',
        upcomingTitle: 'Coming soon',
        upcomingGrammar: 'Grammar lesson articles with clear explanations and examples.',
        upcomingQuizzes: "Personalized daily quizzes and lessons tailored to what you've been studying.",
        communityTitle: 'Join Our Growing Community',
        communityDesc: "If you're enjoying using Hanbok, we'd love for you to join our community! Share your experience with friends and help us grow.",
        discordInvite: 'Join our Discord community for updates, give feedback, and to connect with other learners!',
        leaveFeedback: 'Leave Feedback',
        joinDiscord: 'Join Our Discord',
        shareWebsite: 'Share With Friends',
        linkCopied: 'Link copied to clipboard! Share it with your friends.'
    },
    subscriptionPrompt: {
        title: '¡Apoya el desarrollo de Hanbok!',
        description: '¿Disfrutando de Hanbok? ¡Por favor, considera apoyar el sitio para que pueda continuar desarrollando nuevas funciones, mejorando las existentes y manteniendo el sitio en funcionamiento!',
        basicTierTitle: 'Nivel Básico - $4/mes',
        basicTierDesc: 'Obtén análisis ilimitados de frases, frases guardadas ilimitadas y tarjetas ilimitadas para todas tus necesidades de aprendizaje.',
        plusTierTitle: 'Nivel Plus - $10/mes',
        plusTierDesc: '¡Desbloquea todo! Análisis, guardados, generaciones de audio, extracciones de imágenes, información de palabras ilimitadas y soporte prioritario.',
        callToAction: '¡Tu apoyo marca una gran diferencia!',
        viewPricing: 'Ver Planes o Donar',
        maybeLater: 'Quizás más tarde'
    },
    history: {
        pageTitle: 'Hanbok - Historial',
        title: 'Historial',
        libraryBlurb: 'Vuelve a cada análisis y lleva el registro de lo que has explorado.',
        searchPlaceholder: 'Buscar historial',
        showAll: 'Todos los elementos',
        showSentences: 'Frases',
        showExtended: 'Textos extendidos',
        extendedBadge: 'Texto extendido',
        extendedNoSummary: 'Ábrelo para ver el desglose completo',
        untitledExtendedText: 'Texto extendido sin título',
        sentencesCount: '{count} frases',
        loading: 'Cargando...',
        noSentences: 'No se encontraron frases.',
        generateSentences: '¡Genera algunas frases para verlas aquí!',
        createdOn: 'Creado el',
        prev: 'Anterior',
        next: 'Siguiente',
        pageOf: 'Página {current} de {total}',
        fetchError: 'Error al obtener las frases.'
    },
    tutor: {
        pageTitle: 'Hanbok - Tutor IA',
        chatHistory: 'Historial de chat',
        newChat: '+ Nuevo chat',
        collapseSidebar: 'Colapsar barra lateral',
        showSidebar: 'Mostrar barra lateral',
        loadingConversations: 'Cargando conversaciones...',
        noConversations: 'Aún no hay conversaciones',
        deleteConversation: 'Eliminar conversación',
        deleteConfirm: '¿Estás seguro de que deseas eliminar esta conversación?',
        deleteFailed: 'No se pudo eliminar la conversación',
        linkedTo: 'Vinculado a:',
        sentencePreview: {
            title: 'Preguntando sobre el análisis de la frase:',
            conversationsUsed: 'conversaciones usadas',
            limitWarning: 'Has alcanzado el límite de conversaciones para esta frase. Mejora tu plan para más.',
            limitReached: 'Has alcanzado el límite de conversaciones para esta frase ({count}/{maxAllowed}). Por favor, mejora tu plan o usa una conversación existente.'
        },
        activeSentence: {
            discussing: 'Discutiendo la frase:',
            viewAnalysis: 'Ver análisis completo →'
        },
        messages: {
            aiTutor: 'Tutor IA',
            writing: 'Escribiendo',
            aiThinking: 'La IA está pensando',
            typePlaceholder: 'Escribe tu mensaje...',
            startPlaceholder: 'Inicia una nueva conversación...',
            send: 'Enviar'
        },
        intro: {
            title: '¿Preguntas? - ¡Pregunta lo que sea!',
            chooseLanguage: 'Elige tu idioma objetivo:',
            description: '¡Estoy aquí para ayudarte a aprender! Pregúntame sobre reglas gramaticales, significados de palabras, pronunciación, contexto cultural o cualquier otra cosa que te dé curiosidad.',
            tryAsking: 'Intenta preguntar:'
        },
        errors: {
            createFailed: 'No se pudo crear la conversación',
            sendFailed: 'No se pudo enviar el mensaje'
        },
        limits: {
            monthlyConversations: 'Conversaciones mensuales',
            freeUserRestriction: 'Los usuarios gratuitos solo pueden iniciar conversaciones desde las páginas de análisis de oraciones. Mejora para iniciar conversaciones desde cero.',
            monthlyLimitReached: 'Has alcanzado el límite mensual de conversaciones.',
            freeUserNotice: 'Los usuarios gratuitos solo pueden iniciar conversaciones desde frases.',
            monthlyLimitReachedWarning: 'Límite mensual alcanzado. Mejora para tener más conversaciones.',
            messageLimitReached: 'Has alcanzado el límite de mensajes ({limit}) en esta conversación. Inicia una nueva o mejora tu plan.'
        }
    },
    lessons: {
        comingSoon: "Próximamente"
    },
    sidebar: {
        myAccount: "Mi cuenta",
        analyzeText: "Analizar texto",
        savedSentences: "Frases guardadas",
        flashcards: "Tarjetas",
        koreanTyping: "Escritura Coreana",
        learnHangeul: "Aprender Hangeul",
        tutor: "Tutor",
        history: "Historial",
        lyrics: "Letras",
        lessons: "Lecciones",
        feedback: "Comentarios",
        viewPlans: "Ver planes",
        navigation: "Navegación"
    },
    extended_text: {
        open_walkthrough: "Ver Tutorial"
    },
}; 
