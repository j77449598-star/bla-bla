# ARMOR IMPRESS — Minecraft Bedrock 1.26

Addon com Behavior Pack e Resource Pack próprios. O item **ARMOR IMPRESS** está na categoria Equipamento do Criativo; ao usá-lo em um bloco, coloca um manequim sem braços. O manequim não recebe dano, aceita somente capacete, peitoral, calças e botas de couro e exibe cada peça equipada.

## Instalação

1. Abra `ArmorImpress_Bedrock_1.26.mcaddon` com o Minecraft Bedrock para importar os dois packs.
2. No mundo, ative **ARMOR IMPRESS - Comportamento** e **ARMOR IMPRESS - Recursos** nas seções de Behavior Packs e Resource Packs.
3. Ative os experimentos de Script API se a sua plataforma/versão os solicitar. A dependência declarada é `@minecraft/server` 2.6.0, destinada ao Bedrock 1.26.
4. Entre no mundo em Survival; se houver quatro espaços livres, receberá uma única vez um conjunto de armadura de couro. Se não houver espaço, libere quatro slots e o addon tentará novamente.
5. Pegue **ARMOR IMPRESS** no Criativo e use-o em um bloco. Toque rapidamente no manequim segurando uma das quatro peças para equipá-la; toque com a mão vazia para retirar a primeira peça disponível. A peça retirada ocupa o slot de mão vazio.

O conjunto inicial não inclui o item ARMOR IMPRESS e não é entregue no Criativo. A marca de entrega fica salva no jogador, portanto morrer ou renascer não concede outro conjunto.

## Arquivos-fonte

- `BP_ArmorImpress/`: item, entidade, manifest, Script API e textos.
- `RP_ArmorImpress/`: manifest, geometria, render controller e texturas.
- `ArmorImpress_Bedrock_1.26.mcaddon`: pacote pronto para importar.

Os arquivos `.mcpack` individuais também estão incluídos na raiz do pacote `.mcaddon`.
