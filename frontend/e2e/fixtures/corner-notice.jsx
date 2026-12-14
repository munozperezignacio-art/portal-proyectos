import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/index.css';
import CornerNotice from '../../src/components/CornerNotice';

function Fixture() {
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  return <div style={{ transform: 'translateX(0)', minHeight: 2000 }}>
    <button onClick={() => setSuccessMsg('Registro guardado')}>Guardar</button>
    <button onClick={() => setErrorMsg('No fue posible eliminar')}>Fallar</button>
    <CornerNotice success={successMsg} error={errorMsg} onDismissSuccess={() => setSuccessMsg('')} onDismissError={() => setErrorMsg('')} />
  </div>;
}
createRoot(document.getElementById('root')).render(<Fixture />);
