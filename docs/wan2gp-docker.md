# Wan2GP local no Docker

O Compose executa o aplicativo e o WanGP em serviços separados. O servidor MCP
fica acessível apenas na rede interna do Compose; a interface Web fica em
`http://localhost:3001/local`. Na tela inicial sem chave MuAPI, selecione
**Usar IA local com Wan2GP**. O Image Studio e o Video Studio também têm um
atalho para a tela local. Os modelos comerciais continuam disponíveis em
`/studio` com uma chave MuAPI.

É necessário Docker com acesso a GPU NVIDIA. A construção padrão é para a
arquitetura CUDA 8.9 (RTX 40); defina `CUDA_ARCHITECTURES` para outra GPU.
O primeiro início clona a revisão fixa do WanGP e a primeira geração pode baixar
vários gigabytes de pesos. Os arquivos do WanGP ficam no volume
`open-generative-ai-wan2gp-data`; os resultados servidos pelo aplicativo ficam
em `open-generative-ai-local-output`. Não use `docker compose down -v` se
quiser manter modelos e resultados.

```powershell
docker compose up -d --build
docker compose logs -f wan2gp
```

O Compose publica a interface em `127.0.0.1` por padrão, pois o endpoint local
não possui autenticação. Para acesso em rede é necessário configurar proteção
de acesso e HTTPS em um proxy confiável antes de alterar `BIND_ADDRESS`. Não
publique a porta MCP diretamente. Para alterar a porta local, defina `APP_PORT`.

O histórico é mantido no navegador e os arquivos no volume Docker. Os jobs em
andamento são mantidos na memória do aplicativo e não sobrevivem à reinicialização
do contêiner Web. Uma geração local por vez é permitida.
