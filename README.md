# Uppercase cante karaokê

Cole a letra de uma música e ela fica em maiúsculas, pronta para cantar. Dá para
pôr cifras (ou notas) em cima da sílaba certa e anotações ao lado da linha, sem
mexer no espaçamento da letra.

## Como usar

- **Letra:** cole ou digite. Hífen vira espaço. Se colar uma cifra inteira (acordes
  em cima da letra), os acordes vão sozinhos para o lugar certo.
- **Cifra** (`Ctrl+K`): entra onde está o cursor. No balão, `Espaço` salva e pula
  para a próxima palavra. Clique numa cifra para editar, arraste para mover.
- **Anotação** (`Ctrl+Enter`): fica à esquerda da linha.
- **Cantar:** `Espaço` ou `↓` avança a linha, `Backspace` ou `↑` volta; também dá para
  clicar na linha. `+` e `-` mudam o tamanho da letra, sem quebrar nenhuma linha:
  quando a mais comprida já ocupa a tela, as outras continuam crescendo.
- **Nova** começa outra música, com título se quiser. As anteriores ficam em
  **Músicas**, onde dá para abrir, copiar uma ou todas e limpar tudo para a próxima
  sessão. Tudo fica salvo só no navegador.

## Desenvolvimento

```bash
npm install
npm run dev
```

O app abre em http://localhost:3000. Veja a arquitetura em [CLAUDE.md](CLAUDE.md).
