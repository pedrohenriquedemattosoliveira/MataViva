# Fotos de teste

As fotos `fogo_simulado.jpg`, `ceu_azul.jpg` e `noite_escura.jpg` são
**imagens sintéticas** (cor sólida gerada por script), usadas só para
validar o pipeline (leitura do arquivo, chamada ao CLI/API, parsing,
cache). Elas **não substituem fotos reais de incêndio** para calibrar a
triagem.

Antes da demo, troque por fotos reais (ou pelo menos realistas) de:
- fogo real em vegetação
- fumaça
- pôr do sol / neblina (falso positivo clássico)
- churrasqueira / queima controlada

e rode `python backend/scripts/precalcular_demo.py` de novo para
recalcular o cache com elas. Mantenha `casos.json` atualizado com o nome
de cada arquivo e a descrição que o morador "digitaria".
