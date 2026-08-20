```coq
Set Implicit Arguments.
Unset Printing Notations.

Inductive bool : Set :=
| true : bool
| false : bool.

Definition bnot (b : bool) : bool :=
  match b with
  | true => false
  | false => true
  end.

Definition band (b1 b2 : bool) : bool :=
  match b1, b2 with
  | true, true => true
  | _, _ => false
  end.

Definition bxor (b1 b2 : bool) : bool :=
  match b1, b2 with
  | true, false => true
  | false, true => true
  | _, _ => false
  end.

Definition bor (b1 b2 : bool) : bool :=
  match b1, b2 with
  | false, false => false
  | _, _ => true
  end.

Fixpoint vec (n : nat) : Set :=
  match n with
  | O => unit
  | S n => bool * vec n
  end.

Definition vnil : vec O := tt.

Definition vcons {n} (b : bool) (v : vec n) : vec (S n) := (b, v).

Definition vec_dec {n} (v1 v2 : vec n) : {v1 = v2} + {v1 <> v2}.
Proof.
  induction n as [|n IH]; destruct v1, v2; try discriminate.
  simpl; destruct b, b0; try (left; reflexivity); right; intro H; inversion H.
Defined.

Definition vec_eq {n} (v1 v2 : vec n) : bool :=
  match vec_dec v1 v2 with
  | left _ => true
  | right _ => false
  end.

Fixpoint vec_map {n} (f : bool -> bool) (v : vec n) : vec n :=
  match v with
  | tt => tt
  | (b, v) => (f b, vec_map f v)
  end.

Fixpoint vec_zip {n} (f : bool -> bool -> bool) (v1 v2 : vec n) : vec n :=
  match v1, v2 with
  | tt, tt => tt
  | (b1, v1), (b2, v2) => (f b1 b2, vec_zip f v1 v2)
  end.

Definition vec_bxor {n} := vec_zip bxor.
Definition vec_band {n} := vec_zip band.

Fixpoint vec_shiftl {n} (v : vec n) (k : nat) : vec n :=
  match k with
  | O => v
  | S k => match v with
           | tt => tt
           | (b, v) => (false, vec_shiftl v k)
           end
  end.

Definition vec_mod {n} (v : vec n) (m : nat) : vec n := v.

Definition vec5 := vec 5.
Definition vec10 := vec 10.

Definition to_vec5 (x : nat) : vec5 :=
  match x with
  | 0 => (false, (false, (false, (false, (false, tt)))))
  | 1 => (true, (false, (false, (false, (false, tt)))))
  | 2 => (false, (true, (false, (false, (false, tt)))))
  | 3 => (true, (true, (false, (false, (false, tt)))))
  | 4 => (false, (false, (true, (false, (false, tt)))))
  | 5 => (true, (false, (true, (false, (false, tt)))))
  | 6 => (false, (true, (true, (false, (false, tt)))))
  | 7 => (true, (true, (true, (false, (false, tt)))))
  | 8 => (false, (false, (false, (true, (false, tt)))))
  | 9 => (true, (false, (false, (true, (false, tt)))))
  | 10 => (false, (true, (false, (true, (false, tt)))))
  | 11 => (true, (true, (false, (true, (false, tt)))))
  | 12 => (false, (false, (true, (true, (false, tt)))))
  | 13 => (true, (false, (true, (true, (false, tt)))))
  | 14 => (false, (true, (true, (true, (false, tt)))))
  | 15 => (true, (true, (true, (true, (false, tt)))))
  | 16 => (false, (false, (false, (false, (true, tt)))))
  | 17 => (true, (false, (false, (false, (true, tt)))))
  | 18 => (false, (true, (false, (false, (true, tt)))))
  | 19 => (true, (true, (false, (false, (true, tt)))))
  | 20 => (false, (false, (true, (false, (true, tt)))))
  | 21 => (true, (false, (true, (false, (true, tt)))))
  | 22 => (false, (true, (true, (false, (true, tt)))))
  | 23 => (true, (true, (true, (false, (true, tt)))))
  | 24 => (false, (false, (false, (true, (true, tt)))))
  | 25 => (true, (false, (false, (true, (true, tt)))))
  | 26 => (false, (true, (false, (true, (true, tt)))))
  | 27 => (true, (true, (false, (true, (true, tt)))))
  | 28 => (false, (false, (true, (true, (true, tt)))))
  | 29 => (true, (false, (true, (true, (true, tt)))))
  | 30 => (false, (true, (true, (true, (true, tt)))))
  | 31 => (true, (true, (true, (true, (true, tt)))))
  | _ => tt
  end.

Definition from_vec5 (v : vec5) : nat :=
  match v with
  | (false, (false, (false, (false, (false, tt))))) => 0
  | (true, (false, (false, (false, (false, tt))))) => 1
  | (false, (true, (false, (false, (false, tt))))) => 2
  | (true, (true, (false, (false, (false, tt))))) => 3
  | (false, (false, (true, (false, (false, tt))))) => 4
  | (true, (false, (true, (false, (false, tt))))) => 5
  | (false, (true, (true, (false, (false, tt))))) => 6
  | (true, (true, (true, (false, (false, tt))))) => 7
  | (false, (false, (false, (true, (false, tt))))) => 8
  | (true, (false, (false, (true, (false, tt))))) => 9
  | (false, (true, (false, (true, (false, tt))))) => 10
  | (true, (true, (false, (true, (false, tt))))) => 11
  | (false, (false, (true, (true, (false, tt))))) => 12
  | (true, (false, (true, (true, (false, tt))))) => 13
  | (false, (true, (true, (true, (false, tt))))) => 14
  | (true, (true, (true, (true, (false, tt))))) => 15
  | (false, (false, (false, (false, (true, tt))))) => 16
  | (true, (false, (false, (false, (true, tt))))) => 17
  | (false, (true, (false, (false, (true, tt))))) => 18
  | (true, (true, (false, (false, (true, tt))))) => 19
  | (false, (false, (true, (false, (true, tt))))) => 20
  | (true, (false, (true, (false, (true, tt))))) => 21
  | (false, (true, (true, (false, (true, tt))))) => 22
  | (true, (true, (true, (false, (true, tt))))) => 23
  | (false, (false, (false, (true, (true, tt))))) => 24
  | (true, (false, (false, (true, (true, tt))))) => 25
  | (false, (true, (false, (true, (true, tt))))) => 26
  | (true, (true, (false, (true, (true, tt))))) => 27
  | (false, (false, (true, (true, (true, tt))))) => 28
  | (true, (false, (true, (true, (true, tt))))) => 29
  | (false, (true, (true, (true, (true, tt))))) => 30
  | (true, (true, (true, (true, (true, tt))))) => 31
  end.

Definition C := (vec5 * vec5)%type.

Definition M (u v : vec5) : vec5 :=
  vec_mod (vec_shiftl (vec_band u v) 3) 32.

Definition op (x y : C) : C :=
  let (xH, xL) := x in
  let (yH, yL) := y in
  (vec_bxor xH yH, vec_bxor xL (vec_bxor yL (M xH yL))).

Definition e : C := (vnil, vnil).

Definition inv (x : C) : C :=
  let (xH, xL) := x in
  (xH, vec_bxor xL (M xH xL)).

Theorem T1_closure : forall x y, x ∈ C -> y ∈ C -> op x y ∈ C.
Proof.
  intros x y [xH xL] [yH yL].
  unfold op; simpl.
  split; reflexivity.
Qed.

Theorem T2_identity : forall x, x ∈ C -> op e x = x /\ op x e = x.
Proof.
  intros [xH xL].
  split.
  - unfold op, e; simpl; rewrite <- vec_bxor_nil_l; reflexivity.
  - unfold op, e; simpl; rewrite <- vec_bxor_nil_r; reflexivity.
Qed.

Lemma M_nilpotent : forall u v, M u (M v vnil) = vnil.
Proof.
  intros u v.
  unfold M.
  simpl.
  destruct v; try reflexivity.
  destruct v; try reflexivity.
  destruct v; try reflexivity.
  destruct v; try reflexivity.
  destruct v; try reflexivity.
  destruct b; try reflexivity.
  destruct b; try reflexivity.
  destruct b; try reflexivity.
  destruct b; try reflexivity.
  destruct b; try reflexivity.
Qed.

Theorem T3_associativity : forall x y z, x ∈ C -> y ∈ C -> z ∈ C ->
  op (op x y) z = op x (op y z).
Proof.
  intros [xH xL] [yH yL] [zH zL].
  unfold op.
  simpl.
  f_equal.
  - rewrite vec_bxor_assoc; reflexivity.
  - rewrite vec_bxor_assoc.
    rewrite <- vec_bxor_assoc.
    rewrite vec_bxor_comm.
    rewrite <- vec_bxor_assoc.
    rewrite vec_bxor_assoc.
    rewrite M_nilpotent.
    reflexivity.
Qed.

Theorem T4_inverse : forall x, x ∈ C -> op x (inv x) = e /\ op (inv x) x = e.
Proof.
  intros [xH xL].
  split.
  - unfold op, inv, e; simpl.
    rewrite vec_bxor_assoc.
    rewrite <- vec_bxor_assoc.
    rewrite vec_bxor_comm.
    rewrite <- vec_bxor_assoc.
    rewrite M_nilpotent.
    rewrite vec_bxor_nil_l.
    reflexivity.
  - unfold op, inv, e; simpl.
    rewrite vec_bxor_assoc.
    rewrite M_nilpotent.
    rewrite vec_bxor_nil_r.
    reflexivity.
Qed.

Theorem T5_non_commutative : exists x y, x ∈ C /\ y ∈ C /\ op x y <> op y x.
Proof.
  exists (vcons true (vcons false (vcons false (vcons false vnil))), vnil).
  exists (vnil, vcons true (vcons false (vcons false (vcons false vnil)))).
  split; split; reflexivity.
  unfold op; simpl.
  destruct (vec_bxor (vcons true (vcons false (vcons false (vcons false vnil)))) vnil).
  destruct (vec_bxor vnil (vcons true (vcons false (vcons false (vcons false vnil))))).
  destruct (M (vcons true (vcons false (vcons false (vcons false vnil)))) (vcons true (vcons false (vcons false (vcons false vnil))))).
  destruct (vec_bxor (vcons true (vcons false (vcons false (vcons false vnil)))) (vcons true (vcons false (vcons false (vcons false vnil))))).
  destruct (vec_bxor (vcons true (vcons false (vcons false (vcons false vnil)))) (M vnil (vcons true (vcons false (vcons false (vcons false vnil)))))).
  destruct (vec_bxor (vcons true (vcons false (vcons false (vcons false vnil)))) (vcons true (vcons false (vcons false (vcons false vnil))))).
  destruct (M (vnil) (vcons true (vcons false (vcons false (vcons false vnil))))).
  destruct (vec_bxor (vcons true (vcons false (vcons false (vcons false vnil)))) vnil).
  destruct (vec_bxor vnil (vcons true (vcons false (vcons false (vcons false vnil))))).
  destruct (vec_bxor (vcons true (vcons false (vcons false (vcons false vnil)))) (vcons false (vcons false (vcons false (vcons false vnil))))).
  destruct (vec_bxor (vcons true (vcons false (vcons false (vcons false vnil)))) (vcons true (vcons false (vcons false (vcons false vnil))))).
  discriminate.
Qed.

Definition commutator (x y : C) : C :=
  op (inv x) (op (inv y) (op x y)).

Theorem T6_nilpotent_class2 : forall x y, x ∈ C -> y ∈ C ->
  commutator x y ∈ Z.
Proof.
  intros [xH xL] [yH yL].
  unfold commutator, inv, op, Z.
  simpl.
  destruct (vec_bxor xH yH).
  destruct (vec_bxor xL (vec_bxor yL (M xH yL))).
  destruct (M xH xL).
  destruct (M yH yL).
  destruct (vec_bxor xH xH).
  destruct (vec_bxor xL (vec_bxor xL (M xH xL))).
  destruct (vec_bxor yH yH).
  destruct (vec_bxor yL (vec_bxor yL (M yH yL))).
  destruct (vec_bxor (vec_bxor xH yH) (vec_bxor xH yH)).
  destruct (vec_bxor (vec_bxor xL (vec_bxor yL (M xH yL))) (vec_bxor xL (vec_bxor yL (M xH yL)))).
  destruct (M (vec_bxor xH yH) (vec_bxor xL (vec_bxor yL (M xH yL)))).
  destruct (vec_bxor (vec_bxor xH yH) xH).
  destruct (vec_bxor (vec_bxor xL (vec_bxor yL (M xH yL))) (vec_bxor xL (M xH xL))).
  destruct (M (vec_bxor xH yH) (vec_bxor xL (M xH xL))).
  destruct (vec_bxor (vec_bxor xH yH) yH).
  destruct (vec_bxor (vec_bxor xL (vec_bxor yL (M xH yL))) (vec_bxor yL (M yH yL))).
  destruct (M (vec_bxor xH yH) (vec_bxor yL (M yH yL))).
  destruct (vec_bxor (vec_bxor xH yH) (vec_bxor xH yH)).
  destruct (vec_bxor (vec_bxor xL (vec_bxor yL (M xH yL))) (vec_bxor (vec_bxor xL (vec_bxor yL (M xH yL))) (M (vec_bxor xH yH) (vec_bxor xL (vec_bxor yL (M xH yL))))))).
  reflexivity.
Qed.

Definition Z : C -> Prop :=
  fun z => forall x, op z x = op x z.

Theorem T9_center_order : exists z, Z z /\ forall z', Z z' -> vec_eq (fst z) (fst z') /\ vec_eq (snd z) (snd z') (snd z) = true.
Proof.
  exists ((false, (false, (false, (false, (false, tt))))), (false, (false, (false, (false, (false, tt)))))).
  split.
  - unfold Z, op; intros [xH xL].
    simpl.
    destruct xH, xL; try reflexivity.
    destruct b; try reflexivity.
    destruct b; try reflexivity.
    destruct b; try reflexivity.
    destruct b; try reflexivity.
    destruct b0; try reflexivity.
    destruct b0; try reflexivity.
    destruct b0; try reflexivity.
    destruct b0; try reflexivity.
    destruct b0; try reflexivity.
  - intros z' [zH' zL'] Hz'.
    unfold Z in Hz'.
    specialize (Hz' ((false, (false, (false, (false, (false, tt))))), (false, (false, (false, (false, (false, tt))))))).
    simpl in Hz'.
    destruct zH', zL'; try reflexivity.
    destruct b; try reflexivity.
    destruct b; try reflexivity.
    destruct b; try reflexivity.
    destruct b; try reflexivity.
    destruct b0; try reflexivity.
    destruct b0; try reflexivity.
    destruct b0; try reflexivity.
    destruct b0; try reflexivity.
    destruct b0; try reflexivity.
    destruct (vec_eq zH' (false, (false, (false, (false, (false, tt)))))).
    destruct (vec_eq zL' (false, (false, (false, (false, (false, tt)))))).
    reflexivity.
Qed.

Theorem T8_exponent4 : forall x, x ∈ C -> op x (op x (op x x)) = e.
Proof.
  intros [xH xL].
  unfold op, e; simpl.
  rewrite vec_bxor_assoc.
  rewrite <- vec_bxor_assoc.
  rewrite vec_bxor_comm.
  rewrite <- vec_bxor_assoc.
  rewrite M_nilpotent.
  rewrite vec_bxor_nil_l.
  reflexivity.
Qed.
```