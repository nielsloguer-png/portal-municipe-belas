# Portal de Belas

## Abrir

Faça duplo clique em `iniciar.bat`. O portal abre em http://localhost:8080. Só precisa de Python 3.12 ou mais recente.
Usam a internet a previsão do tempo e o mapa onde se marca o sítio de um problema.

Os telefones e palavras-passe dos três acessos estão em `dados/belas/acessos.txt`. Para recomeçar do zero, feche o portal e apague a pasta `dados`.
A gestão está em http://localhost:8080/gestao.

## Roteiro para a apresentação (cerca de 10 minutos)

1. **Início:** escreva «terreno» na procura e abra «Verificar um terreno antes de comprar».
2. **O meu bairro:** escolha o bairro, responda se há água e partilhe o preço da cisterna.
3. **Juventude:** peça o Passe Jovem, inscreva-se numa acção e reserve um campo.
4. **Gestão, Juventude e bairros:** confirme a presença. As horas aparecem no passe. Aprove o talento que está à espera.
5. **Verificar documento:** escreva o código do passe e mostre que as horas são verdadeiras.
6. **Serviços:** faça um pedido como morador e conclua-o como técnico.

## Antes de abrir ao público

- Autorização da Administração para usar o nome e as marcas. Os logótipos foram redesenhados a partir do cartaz oficial dos 15 anos: peça os ficheiros originais.
- Confirmar nomes e cargos, prazos, taxas e documentos de cada serviço.
- Confirmar os horários dos espaços da Escola n.º 5019 e as datas das acções de voluntariado. São propostas.
- Telefone, WhatsApp e email em Definições, ainda vazios.
- Trocar as fotografias por outras do município, em Conteúdos. Muitas são de Luanda ou ilustrativas, e as legendas dizem-no.
- Texto de privacidade visto por um jurista, em especial para menores de 18 anos no Passe Jovem.
- Apagar os exemplos em Definições.
- Servidor com HTTPS, palavras-passe novas e cópia de segurança diária da pasta `dados`.

Não envia SMS nem email e não está ligado ao Multicaixa.

## Demonstração na internet

https://nielsloguer-png.github.io/portal-municipe-belas/

Gera-se com `python ferramentas/publicar_demo.py <pasta>` e publica-se no ramo `gh-pages`. Cada aparelho tem os seus próprios dados.

## Estrutura

| Ficheiro | Para que serve |
|---|---|
| `municipios/belas/` | Textos, serviços, notícias e contactos |
| `app/portal.py`, `app/gestao.py` | Parte pública e administração |
| `app/cidade.py` | Bairros, Passe Jovem, talentos, espaços e voluntariado |
| `publico/` | Páginas, estilos e fotografias |
| `testes.py` | Testes de ponta a ponta: `python testes.py` |
