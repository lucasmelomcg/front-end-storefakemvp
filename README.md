# FakeStore MVP — Frontend

Interface de uma loja online que exibe produtos da **FakeStore API** (componente externo) e registra pedidos na **API de Pedidos** (componente desenvolvido).

---

## Arquitetura

```mermaid
graph TD
    U(["👤 Usuário"])

    subgraph Docker["Containers Docker"]
        FE["🌐 Frontend — FakeStore MVP<br/>nginx · porta 80<br/><i>HTML + CSS + JS</i>"]
        BE["⚙️ Backend — API de Pedidos<br/>FastAPI · porta 8000<br/><i>Python + SQLite</i>"]
    end

    EXT["📦 FakeStore API<br/>fakestoreapi.com<br/><i>API Externa — gratuita</i>"]
    DB[("🗄️ SQLite<br/>loja.db")]

    U -->|"Acessa"| FE

    FE -->|"GET /products<br/>GET /products/categories<br/>GET /products/category/:cat"| EXT

    FE -->|"GET /pedidos<br/>POST /pedidos<br/>PUT /pedidos/:id<br/>DELETE /pedidos/:id<br/>GET /stats"| BE

    BE --> DB
```

> **Cenário 1** — Interface consome a API externa (FakeStore) diretamente e se comunica com a API de Pedidos para persistir os dados.

---

## Funcionalidades

- **Catálogo de produtos** carregado da FakeStore API com filtro por categoria e ordenação (menor preço / maior preço / melhor avaliação)
- **Carrinho** persistido no `localStorage` com controle de quantidade
- **Checkout** que registra o pedido na API back-end via `POST /pedidos`
- **Histórico de pedidos** com filtro por status e paginação (`GET /pedidos`)
- **Atualização de status** do pedido (`PUT /pedidos/{id}`)
- **Exclusão de pedido** com confirmação (`DELETE /pedidos/{id}`)
- **Estatísticas** (total de pedidos, receita, ticket médio, distribuição por status)

---

## API Externa utilizada

**FakeStore API** — `https://fakestoreapi.com`

| Campo | Valor |
|---|---|
| Licença | Gratuita, sem restrições |
| Cadastro | Não necessário |
| Autenticação | Não necessária |

**Rotas utilizadas pelo frontend:**

| Método | Rota | Descrição |
|---|---|---|
| GET | `/products` | Lista todos os produtos |
| GET | `/products/categories` | Lista categorias disponíveis |
| GET | `/products/category/{cat}` | Filtra produtos por categoria |

---

## Pré-requisitos

- [Docker](https://docs.docker.com/get-docker/) instalado

---

## Instalação e execução

### 1. Subir o backend primeiro

```bash
# No diretório do backend
docker build -t shopmvp-backend .
docker run -d -p 8000:8000 --name shopmvp-backend shopmvp-backend
```

### 2. Subir o frontend

```bash
# No diretório do frontend
docker build -t shopmvp-frontend .
docker run -d -p 80:80 --name shopmvp-frontend shopmvp-frontend
```

### 3. Acessar

Abra o navegador em: **http://localhost**

---

## Execução local (sem Docker)

Basta abrir o arquivo `index.html` diretamente no navegador ou usar qualquer servidor HTTP estático:

```bash
# Python
python3 -m http.server 3000

# Node.js (npx)
npx serve .
```

---

## Configuração do backend

A URL do backend está definida no início do arquivo [app.js](app.js):

```javascript
const BACKEND_URL = 'http://localhost:8000';
```

Altere este valor caso o backend esteja em outro endereço.

---

## Estrutura de arquivos

```
frontend/
├── index.html      # Página principal (SPA)
├── style.css       # Estilos customizados
├── app.js          # Lógica da aplicação
├── nginx.conf      # Configuração do servidor nginx
├── Dockerfile      # Instruções para build da imagem Docker
└── README.md       # Esta documentação
```
