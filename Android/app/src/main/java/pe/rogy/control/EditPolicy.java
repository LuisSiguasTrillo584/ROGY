package pe.rogy.control;
/** A stopped review reservation prevents new real visitors, but must not lock the editor. */
final class EditPolicy {
 static void check(boolean moving,boolean trial,boolean occupied,String phase,boolean armed)throws Exception{
  if(moving||trial)throw new Exception("Termina la prueba antes de guardar cambios");
  if(occupied&&!phase.equals("review"))throw new Exception("La misión está ejecutándose. Detén el recorrido antes de editar");
  if(armed)throw new Exception("Desactiva las llamadas antes de editar");
 }
}
