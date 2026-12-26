# Cadmi en sang, ingressos i tabaquisme

[Obre el web de la pr?ctica](https://davidmoralesleitat.github.io/cadmi-nhanes/)

Visualitzaci? de les dades de NHANES 2021?2023. El web inclou un gr?fic de punts amb intervals, un mapa de calor, violins ponderats i un Parallel Sets. La secci? ?Dades, m?tode i l?mits? explica com es calculen les estimacions i enlla?a les fonts.

## Obrir el web en local

Des de l?arrel del repositori, executa `python -m http.server 8000 --directory docs` i obre `http://localhost:8000`. El directori `docs/` inclou el web, D3 i els fitxers CSV agregats que fan servir els gr?fics.

El codi propi es publica amb [llic?ncia MIT](LICENSE). D3 mant? la seva [llic?ncia](docs/vendor/D3-LICENSE.txt). Les dades es regeixen per les [condicions d??s del NCHS](https://www.cdc.gov/nchs/policy/data-user-agreement.html).
