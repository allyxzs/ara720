.PHONY: build test demo grafico serve assets check clean

build:
	./bin/ara720 --version

test:
	node --test tests/*.test.ts

demo:
	./bin/ara720 demo

grafico:
	./bin/ara720 grafico assets/grafico.svg

serve:
	./bin/ara720 serve

assets:
	python3 tools/make_assets.py

check: test
	./bin/ara720 grafico > /tmp/ara720-grafico-check.svg
	diff assets/grafico.svg /tmp/ara720-grafico-check.svg
	./bin/ara720 demo > /dev/null
	./bin/ara720 auditar exemplo/pagina.html --orcamento exemplo/orcamento.json > /dev/null

clean:
	rm -rf node_modules dist
