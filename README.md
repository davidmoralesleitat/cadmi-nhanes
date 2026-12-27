# Cadmi en sang, ingressos i tabaquisme

[Obre la visualització](https://davidmoralesleitat.github.io/cadmi-nhanes/)

Aquest projecte estudia si les diferències de cadmi en sang segons els ingressos es mantenen dins de cada categoria de tabaquisme. Fa servir dades de NHANES del cicle d’agost de 2021 a agost de 2023. El web presenta un gràfic de punts amb intervals, un mapa de calor, violins ponderats i un Parallel Sets.

## Executar el web en local

Des de l’arrel del repositori:

```sh
python serve.py
```

La terminal mostra [http://localhost:8000/](http://localhost:8000/). Clica aquest enllaç i mantén la terminal oberta mentre consultes el web. Si el port 8000 està ocupat, executa `python serve.py --port 8001`. El directori `docs/` inclou l’HTML, el CSS, el JavaScript, D3 7.9.0 i els CSV agregats que consumeixen els gràfics. Per executar el web només cal un servidor HTTP local.

## Dades i llicències

La secció «Dades, mètode i límits» del web explica la mostra, els pesos, els intervals i els criteris de fiabilitat. Els fitxers originals són [metalls en sang](https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2021/DataFiles/PBCD_L.htm), [demografia](https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2021/DataFiles/DEMO_L.htm) i [consum de cigarretes](https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2021/DataFiles/SMQ_L.htm).

Preparació dels agregats:

1. Unió dels tres fitxers per `SEQN` i selecció de la mostra analítica de 5.229 adults amb Python 3.12.
2. Estimació amb R 4.6.2 i `survey` 4.5, amb el pes de flebotomia, els estrats i les unitats primàries de mostreig.
3. Exportació a CSV de les estimacions, els intervals i els resums que fan servir els gràfics.

El codi propi té [llicència MIT](LICENSE). D3 manté la seva [llicència](docs/vendor/D3-LICENSE.txt). Per a les dades, s’apliquen les [condicions d’ús del NCHS](https://www.cdc.gov/nchs/policy/data-user-agreement.html).
