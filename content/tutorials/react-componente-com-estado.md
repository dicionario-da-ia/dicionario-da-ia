## O que você vai fazer

Criar um componente com um campo de texto e uma lista de mensagens. É a estrutura mínima de uma tela de conversa, ainda sem nenhuma IA por trás.

## O código

```javascript
import { useState } from "react";

export default function Conversa() {
  const [mensagens, setMensagens] = useState([]);
  const [texto, setTexto] = useState("");

  function enviar(evento) {
    evento.preventDefault();
    if (!texto.trim()) return;
    setMensagens([...mensagens, texto]);
    setTexto("");
  }

  return (
    <form onSubmit={enviar}>
      <ul>
        {mensagens.map((mensagem, indice) => (
          <li key={indice}>{mensagem}</li>
        ))}
      </ul>
      <label>
        Sua mensagem
        <input value={texto} onChange={(e) => setTexto(e.target.value)} />
      </label>
      <button type="submit">Enviar</button>
    </form>
  );
}
```

## Lendo o código

- `useState` cria um **estado**: um valor que, quando muda, faz o componente ser desenhado de novo. Aqui há dois, a lista de mensagens e o texto do campo.
- `enviar` impede o recarregamento da página, ignora texto vazio, acrescenta a mensagem à lista e limpa o campo.
- `mensagens.map(...)` transforma cada mensagem em um item da lista.
- O `label` em volta do campo garante que leitores de tela anunciem para que ele serve.

## Próximo passo

Para virar uma conversa com IA, a função `enviar` passaria a chamar uma rota do seu servidor, que por sua vez chama o modelo. A chave de API fica no servidor, nunca no navegador. Veja o tutorial sobre rotas de API no Next.js.
