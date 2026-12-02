# LOVEPOD

Catálogo público de pods por cidade, painel do administrador (`/admin`) e PDV do vendedor (`/vendedor`).
Feito com Next.js e Supabase.

## Rodando localmente

Crie um `.env.local` com os dados do projeto Supabase (Project Settings → API):

```
NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-chave-anon-publica
```

```bash
npm install
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000).

## Banco de dados

- Projeto novo: rode `supabase/schema.sql` e depois as migrações de `supabase/migrations/` em ordem.
- Projeto que já existe: rode só as migrações que ainda não rodou, em ordem.

Para rodar um arquivo: Supabase → SQL Editor → cole o conteúdo → **Run**.

## Login e permissões (migração 003)

O login do admin e do vendedor usa o Supabase Auth (email e senha). O papel de cada
usuário fica na tabela `perfis` (`admin` ou `vendedor`).

| Quem | O que pode fazer |
| --- | --- |
| Visitante (chave anon do site) | Só ler cidades ativas, produtos, sabores, preços por cidade e estoque |
| Vendedor | Ler o catálogo e registrar vendas pela função `registrar_venda` (baixa o estoque e grava a venda numa transação só) |
| Admin | Tudo: produtos, preços, estoque, cidades, vendas |
| Usuário logado sem perfil | O mesmo que um visitante |

### Passo a passo para colocar no ar

Faça os passos 1 a 4 **na mesma hora em que publicar o código novo**: o código antigo
grava com a chave pública e para de funcionar assim que a migração roda.

1. **Bloqueie cadastros abertos.** Authentication → Sign In / Providers → desligue
   *Allow new users to sign up*. Assim só existe quem você criar. (Mesmo que alguém
   consiga se cadastrar, sem linha em `perfis` ele não grava nada.)

2. **Rode a migração.** SQL Editor → cole `supabase/migrations/003_auth_e_permissoes.sql` → **Run**.

3. **Crie os usuários.** Authentication → Users → **Add user** → *Create new user*.
   Informe email e senha e marque *Auto Confirm User*. Crie um para você (admin) e um
   para cada vendedor.

4. **Dê o papel de cada um.** No SQL Editor (troque os emails e nomes):

   ```sql
   insert into public.perfis (user_id, nome, papel)
   select id, 'Seu Nome', 'admin' from auth.users where email = 'admin@exemplo.com';

   insert into public.perfis (user_id, nome, papel)
   select id, 'João', 'vendedor' from auth.users where email = 'joao@exemplo.com';
   ```

   O `nome` é o que aparece no PDV e no histórico de vendas.

5. **Publique o código novo** e entre em `/admin` e em `/vendedor` com os emails criados.

### Manutenção

- **Tirar o acesso de alguém:** apague o usuário em Authentication → Users (o perfil
  some junto; as vendas dele ficam no histórico), ou só o perfil:
  `delete from public.perfis where user_id = (select id from auth.users where email = 'joao@exemplo.com');`
- **Trocar a senha:** Authentication → Users → menu do usuário → *Send password recovery*,
  ou apague e crie de novo.
- **Promover a admin:** `update public.perfis set papel = 'admin' where user_id = (select id from auth.users where email = 'joao@exemplo.com');`

### Conferindo que a chave pública não grava

Com a URL e a chave anon do projeto, uma tentativa de alterar preço deve voltar
`401` com `permission denied`:

```bash
curl -i -X PATCH "https://SEU-PROJETO.supabase.co/rest/v1/produtos?id=eq.1" \
  -H "apikey: SUA_CHAVE_ANON" -H "Authorization: Bearer SUA_CHAVE_ANON" \
  -H "Content-Type: application/json" -d '{"preco": 1}'
```

E uma leitura de vendas também deve ser recusada:

```bash
curl -i "https://SEU-PROJETO.supabase.co/rest/v1/vendas" \
  -H "apikey: SUA_CHAVE_ANON" -H "Authorization: Bearer SUA_CHAVE_ANON"
```

## Operações de estoque atômicas (migração 004)

Acrescenta funções no banco para que estoque e caixa nunca fiquem errados quando
o painel e o PDV mexem ao mesmo tempo:

| Função | Usada em | O que garante |
| --- | --- | --- |
| `ajustar_estoque` | Estoque (botões −/+, entrada, corrigir contagem) | Soma/subtrai dentro do banco: uma venda no meio não é "apagada" |
| `excluir_venda` | Vendas (excluir item ou pedido) | Apaga a venda e devolve ao estoque numa operação só |
| `excluir_sabor` | Estoque e Produtos | Recusa sabor já vendido **antes** de mexer no estoque |
| `importar_lote` | Importar lista | Lote inteiro ou nada: repetir depois de um erro não duplica; pod novo exige preço |

Também libera o vendedor a ler **as próprias** vendas (resumo "Hoje" no PDV).

**Como aplicar:** rode `supabase/migrations/004_operacoes_atomicas.sql` no SQL Editor
**antes** de publicar o código novo. Ela só acrescenta coisas, então o site atual
continua funcionando normalmente depois de rodar.
