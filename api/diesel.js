let cache = null;

module.exports = async function (req, res) {
    if (!require('../lib/auth').guard(req,res)) return;
  const url = "https://precoscombustiveis.dgeg.gov.pt/api/PrecoComb/GetDadosPosto?id=94703";

  if (cache && Date.now() - cache.time < 3600000) {
    return res.json({...cache.data, status: "cached"});
  }

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(8000)
    });

    if (!response.ok) throw new Error("DGEG unavailable");

    const json = await response.json();
    const station = json.resultado;

    const diesel = station.Combustiveis.find(
      f => f.TipoCombustivel === "Gasóleo simples"
    );

    const price = parseFloat(
      String(diesel.Preco).replace(",", ".")
    );

    if (!Number.isFinite(price) || price <= 0 ||
        !diesel.DataAtualizacao) {
      throw new Error("Invalid price");
    }

    const data = {
      station: "Plenergy Fátima",
      price,
      updated: diesel.DataAtualizacao,
      source: "DGEG",
      status: "live"
    };

    cache = {time: Date.now(), data};

    return res.json(data);

  } catch {
    return res.json({
      station: "Plenergy Fátima",
      price: cache?.data.price ?? 1.959,
      updated: cache?.data.updated ?? "2026-11-24",
      source: "DGEG",
      status: "fallback"
    });
  }
};
