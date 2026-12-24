# Agenda sacramental HD2


## Quién puede entrar

- El acceso se decide en la pestaña `app_acceso` de la hoja: un correo de Google por fila, en la primera columna. Un cambio tarda como mucho un minuto.
- No hace falta compartir la hoja con quien usa la aplicación.
- Al perder el acceso, la copia guardada en ese móvil se borra la próxima vez que la app se conecte.

## Al cambiar `apps-script/Code.gs`

1. Pega el código en Apps Script y guarda.
2. Ejecuta la función `autorizar` y acepta los permisos. La primera vez crea `app_acceso` con los editores actuales.
3. Implementar > Gestionar implementaciones > Editar (lápiz) > Versión: **Nueva versión** > Implementar. Así la dirección no cambia.

## Reglas

- Nada de nombres, correos ni otros datos del barrio en este repositorio: es público.
- Si la app necesita conectarse a otra web, hay que añadirla en `Content-Security-Policy`, en `index.html`.
