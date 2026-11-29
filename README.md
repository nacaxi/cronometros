# Barbearia Navalha de Ouro

Site de agendamento com login de clientes, escolha de serviços, horário e forma de pagamento.

## Rodar no computador

```
npm install
npm start
```

Abra http://localhost:3000

## Variáveis de ambiente (opcionais)

- `PORT`: porta do servidor (padrão 3000)
- `DB_PATH`: caminho do arquivo do banco SQLite (padrão `barbearia.db` na pasta do projeto)

Em hospedagem, aponte `DB_PATH` para um disco persistente, senão os dados somem a cada deploy.
