# AEGIS Móvil

## Estructura MVVM

El código de la aplicación está organizado por responsabilidad dentro de `src/`:

```text
src/
  models/       Acceso a API, almacenamiento y datos de dominio
  viewmodels/   Estado y lógica de presentación de cada feature
  views/        Pantallas y componentes visuales
```

Las rutas de Expo Router permanecen en `app/` y actúan como adaptadores que
renderizan las vistas correspondientes. Así se conservan las URLs y la
navegación existentes, mientras las vistas delegan la carga y transformación
del estado a sus ViewModels.

## Conectar con la API

Por defecto, la aplicación utiliza la API de Railway:
`https://aegis-production-059845be.up.railway.app/api`. La variable
`EXPO_PUBLIC_API_URL` en `.env` permite seleccionar otra API. Tras cambiarla,
recarga completamente la aplicación en Expo Go.

Para usar la API local con Expo Go:

1. Configura `EXPO_PUBLIC_API_URL=http://<IP-LAN-DEL-PC>/api` en `.env`.
2. El virtual host `aegis` de Apache debe incluir esa IP como `ServerAlias`. Reinicia Apache después de cambiarlo.
3. Conecta el teléfono a la misma red local que el PC. Windows Firewall debe permitir Apache por el puerto 80 en el perfil activo. Usa el perfil privado solo en una red de confianza; no desactives el firewall.
4. Comprueba en el navegador del teléfono que `http://<IP-LAN-DEL-PC>/api/categorias` devuelve JSON.
5. Inicia Metro con `npx expo start --lan` y vuelve a abrir la app en Expo Go.

Si el endpoint no responde en el teléfono, revisa Apache, el firewall y que ambos dispositivos estén en la misma red (no en una red de invitados).

En Railway, `APP_URL` de Laravel debe ser
`https://aegis-production-059845be.up.railway.app` (sin `/api`) para generar
correctamente las URL de la aplicación y del almacenamiento público.
