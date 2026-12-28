import fs from "node:fs";
let s = fs.readFileSync("portable/index.html", "utf8");
for (const name of ["v", "court"])
  s = s.replaceAll(
    "/" + name + ".svg",
    "data:image/svg+xml;base64," +
      fs.readFileSync("public/" + name + ".svg").toString("base64"),
  );
fs.writeFileSync(
  "portable/VANT-Preview.html",
  s.replaceAll(".data:image/svg+xml;base64,", "data:image/svg+xml;base64,"),
);
for(const file of fs.readdirSync("public/licenses")) fs.appendFileSync("portable/VANT-Preview.html","\n<!-- "+fs.readFileSync("public/licenses/"+file,"utf8")+" -->")
