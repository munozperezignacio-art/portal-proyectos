// El cuadro de react-native-signature-canvas ocupa el 100 % del alto y deja sus
// botones fuera de la vista. Aquí el cuadro usa el espacio que sobra y el botón
// "Limpiar" queda siempre visible. "Usar firma" se oculta: la firma se guarda sola.
export const signatureCss=[
 '.m-signature-pad{display:flex;flex-direction:column;box-shadow:none;border:none}',
 '.m-signature-pad--body{flex:1 1 auto;height:auto;min-height:0;bottom:auto;border:1px solid #8a99b0;border-radius:12px}',
 '.m-signature-pad--footer{flex:0 0 auto;height:44px;margin:8px 0 0;padding:0;left:0;right:0;bottom:auto}',
 '.m-signature-pad--footer .description{order:-1;margin:0;font-size:13px;color:#4b5a70}',
 '.m-signature-pad--footer .button{height:44px;line-height:42px;padding:0 20px;font-size:14px;font-weight:700;border-radius:10px}',
 '.m-signature-pad--footer .button.clear{background:#fff;color:#1d4ed8;border:1px solid #1d4ed8}',
 '.m-signature-pad--footer .button.save{display:none}',
].join('');
