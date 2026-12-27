const {DatabaseSync}=require('node:sqlite');
function open(file){
  const db=new DatabaseSync(file);
  if(db.prepare('PRAGMA user_version').get().user_version<1)db.exec(`BEGIN;
    CREATE TABLE build_history(id INTEGER PRIMARY KEY,project TEXT NOT NULL,root TEXT NOT NULL,logo TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN('success','failed')),artifact TEXT,error TEXT,started TEXT NOT NULL,ended TEXT NOT NULL);
    PRAGMA user_version=1;COMMIT;`);
  return {
    add:r=>db.prepare('INSERT INTO build_history(project,root,logo,status,artifact,error,started,ended) VALUES(?,?,?,?,?,?,?,?)')
      .run(r.project,r.root,r.logo,r.status,r.artifact??null,r.error??null,r.started,new Date().toISOString()),
    list:()=>db.prepare('SELECT * FROM build_history ORDER BY id DESC LIMIT 100').all(),
    close:()=>db.close()
  };
}
module.exports={open};
