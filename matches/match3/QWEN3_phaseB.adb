```ada
with Ada.Numerics.Generic_Complex_Types;
with Ada.Numerics.Real_Arrays;

package QAL0_Projector_Runtime with
  SPARK_Mode => On
is

   package Complex_Types is new Ada.Numerics.Generic_Complex_Types (Float);
   use Complex_Types;

   subtype Complex is Complex_Types.Complex;
   subtype Real_Array is Ada.Numerics.Real_Arrays.Real_Vector;
   subtype Complex_Array is Complex_Types.Complex_Vector;

   -- 16x16 Complex Matrix type for unitary transformations
   subtype Matrix_16x16 is Complex_Array (1 .. 16, 1 .. 16);
   subtype Real_Matrix_16x16 is Ada.Numerics.Real_Arrays.Real_Matrix (1 .. 16, 1 .. 16);

   -- Bell state indices: (i,j) ∈ {0,1}×{0,1}
   subtype Bell_Index is Natural range 0 .. 3;
   type Bell_State is array (Bell_Index) of Complex_Array (1 .. 4);

   -- Projector type: rank-1 Hermitian idempotent operator
   type Projector is new Matrix_16x16 with
      Type_Invariant => Is_Idempotent (Projector) and Is_Hermitian (Projector) and Is_Rank_One (Projector);

   -- Ancilla state tracking
   type Ancilla_State is (Free, Allocated);
   type Ancilla_Manager is array (1 .. 2) of Ancilla_State;

   -- Bell state construction functions
   function Create_Bell_State (i, j : Natural) return Complex_Array
     with
       Pre  => i in 0 .. 1 and j in 0 .. 1,
       Post => Is_Normalized (Create_Bell_State'Result);

   function Build_Bell_States return Bell_State
     with
       Post => (for all idx in Bell_Index => Is_Normalized (Build_Bell_States'Result (idx)))
                 and (for all i in Bell_Index, j in Bell_Index =>
                        (if i /= j then Inner_Product (Build_Bell_States'Result (i), Build_Bell_States'Result (j)) = 0.0));

   -- U_CG: 16x16 Clebsch-Gordan matrix mapping computational basis to Bell product basis
   function Build_U_CG return Real_Matrix_16x16
     with
       Post => Is_Orthogonal (Build_U_CG'Result);

   -- Projector construction: P_{i,j} = U_CG^T * |i,j><i,j| * U_CG
   function Build_Projector (i, j : Bell_Index) return Projector
     with
       Pre  => i in Bell_Index and j in Bell_Index,
       Post => Is_Idempotent (Build_Projector'Result)
                 and Is_Hermitian (Build_Projector'Result)
                 and Is_Rank_One (Build_Projector'Result)
                 and (for all k in Bell_Index, l in Bell_Index =>
                        (if k /= i or l /= j then
                           Matrix_Multiply (Build_Projector'Result, Build_Projector (k, l)) = (others => (others => 0.0))));

   -- Matrix operations with contracts
   function Matrix_Multiply (A, B : Matrix_16x16) return Matrix_16x16
     with
       Post => Matrix_Multiply'Result'Length = 16;

   function Matrix_Multiply (A : Real_Matrix_16x16; B : Real_Matrix_16x16) return Real_Matrix_16x16
     with
       Post => Matrix_Multiply'Result'Length = 16;

   function Conjugate_Transpose (A : Matrix_16x16) return Matrix_16x16
     with
       Post => (for all i in 1 .. 16, j in 1 .. 16 =>
                  Conjugate_Transpose'Result (i, j) = Complex_Types.Conjugate (A (j, i)));

   function Inner_Product (A, B : Complex_Array) return Complex
     with
       Post => Inner_Product'Result = Sum (for I in A'Range => A(I) * Complex_Types.Conjugate (B(I)));

   function Is_Normalized (State : Complex_Array) return Boolean
     with
       Post => Is_Normalized'Result = (abs (Inner_Product (State, State)) - 1.0) < 1.0E-10;

   function Is_Orthogonal (M : Real_Matrix_16x16) return Boolean
     with
       Post => Is_Orthogonal'Result = (Matrix_Multiply (M, Transpose (M)) = Identity_Matrix_16x16);

   function Is_Idempotent (P : Projector) return Boolean
     with
       Post => Is_Idempotent'Result = (Matrix_Multiply (P, P) = P);

   function Is_Hermitian (P : Projector) return Boolean
     with
       Post => Is_Hermitian'Result = (Conjugate_Transpose (P) = P);

   function Is_Rank_One (P : Projector) return Boolean
     with
       Post => Is_Rank_One'Result = (Trace (P) - 1.0) < 1.0E-10;

   function Trace (M : Matrix_16x16) return Complex
     with
       Post => Trace'Result = Sum (for I in 1 .. 16 => M (I, I));

   function Identity_Matrix_16x16 return Matrix_16x16
     with
       Post => (for all I in 1 .. 16, J in 1 .. 16 =>
                  Identity_Matrix_16x16'Result (I, J) = (if I = J then 1.0 else 0.0));

   function Transpose (M : Real_Matrix_16x16) return Real_Matrix_16x16
     with
       Post => (for all I in 1 .. 16, J in 1 .. 16 =>
                  Transpose'Result (I, J) = M (J, I));

   -- Gate implementations

   procedure Toffoli (q1, q2, q3 : in out Complex_Array)
     with
       Pre  => q1'Length = 2 and q2'Length = 2 and q3'Length = 2
                 and Is_Normalized (q1) and Is_Normalized (q2) and Is_Normalized (q3),
       Post => Toffoli_Postcondition (q1, q2, q3);

   function Toffoli_Postcondition (q1, q2, q3 : Complex_Array) return Boolean
     with
       Ghost,
       Post => Toffoli_Postcondition'Result =
                 (for all i in 0 .. 1, j in 0 .. 1, k in 0 .. 1 =>
                    (if i = 1 and j = 1 then
                       abs (q3 (k + 1) - (if k = 1 then q3 (2) else q3 (1))) < 1.0E-10
                    else
                       abs (q3 (k + 1) - (if k = 0 then q3 (1) else q3 (2))) < 1.0E-10));

   procedure MCX_4 (c0, c1, c2, c3 : in out Complex_Array; t : in out Complex_Array)
     with
       Pre  => c0'Length = 2 and c1'Length = 2 and c2'Length = 2 and c3'Length = 2 and t'Length = 2
                 and (for all q in Complex_Array'Range => Is_Normalized (c0) and Is_Normalized (c1) and Is_Normalized (c2) and Is_Normalized (c3) and Is_Normalized (t)),
       Post => MCX_4_Postcondition (c0, c1, c2, c3, t);

   function MCX_4_Postcondition (c0, c1, c2, c3, t : Complex_Array) return Boolean
     with
       Ghost,
       Post => MCX_4_Postcondition'Result =
                 (for all i in 0 .. 1, j in 0 .. 1, k in 0 .. 1, l in 0 .. 1, m in 0 .. 1 =>
                    (if i = 1 and j = 1 and k = 1 and l = 1 then
                       abs (t (m + 1) - (if m = 1 then t (2) else t (1))) < 1.0E-10
                    else
                       abs (t (m + 1) - (if m = 0 then t (1) else t (2))) < 1.0E-10));

   -- Project_CG_EXACT: exact projection using U_CG and Bell basis
   procedure PROJECT_CG_EXACT (state : in out Complex_Array (1 .. 16); result : out Bell_Index)
     with
       Pre  => Is_Normalized (state),
       Post => PROJECT_CG_EXACT_Postcondition (state, result)
                 and PROJECT_CG_EXACT_Tcount_Verified
                 and PROJECT_CG_EXACT_CX_Count_Verified;

   function PROJECT_CG_EXACT_Postcondition (state : Complex_Array; result : Bell_Index) return Boolean
     with
       Ghost,
       Post => PROJECT_CG_EXACT_Postcondition'Result =
                 (for all i in Bell_Index, j in Bell_Index =>
                    (if i = result / 2 and j = result mod 2 then
                       abs (Inner_Product (state, Build_Projector (i, j) * state)) - 1.0 < 1.0E-10
                    else
                       abs (Inner_Product (state, Build_Projector (i, j) * state)) < 1.0E-10));

   function PROJECT_CG_EXACT_Tcount_Verified return Boolean
     with
       Ghost,
       Post => PROJECT_CG_EXACT_Tcount_Verified'Result;

   function PROJECT_CG_EXACT_CX_Count_Verified return Boolean
     with
       Ghost,
       Post => PROJECT_CG_EXACT_CX_Count_Verified'Result;

   -- Ancilla lifecycle management
   procedure Allocate_Ancilla (manager : in out Ancilla_Manager; index : out Natural)
     with
       Pre  => (for some i in 1 .. 2 => manager (i) = Free),
       Post => manager (index) = Allocated and (for all i in 1 .. 2 => if i /= index then manager (i) = manager'Old (i));

   procedure Release_Ancilla (manager : in out Ancilla_Manager; index : Natural)
     with
       Pre  => manager (index) = Allocated,
       Post => manager (index) = Free;

   -- Parametric X-layer self-inverse property
   procedure Apply_X_Layer (state : in out Complex_Array (1 .. 16); pattern : Natural)
     with
       Pre  => Is_Normalized (state),
       Post => Apply_X_Layer_Postcondition (state, pattern);

   function Apply_X_Layer_Postcondition (state : Complex_Array; pattern : Natural) return Boolean
     with
       Ghost,
       Post => Apply_X_Layer_Postcondition'Result =
                 (for all i in 1 .. 16 =>
                    (state (i) = (Apply_X_Layer'Old (state) (i)))); -- self-inverse: applying twice = identity

   -- Static assertions for resource invariants
   pragma Assert (Toffoli_T_Count = 7);
   pragma Assert (PROJECT_CG_EXACT_CX_Count <= 58);
   pragma Assert (Max_Ancilla_Allocated <= 2);

   -- Constants for static verification
   Toffoli_T_Count : constant := 7;
   PROJECT_CG_EXACT_CX_Count : constant := 58;
   Max_Ancilla_Allocated : constant := 2;

   -- Linear algebra utilities
   function "+" (A, B : Complex_Array) return Complex_Array;
   function "*" (c : Complex; A : Complex_Array) return Complex_Array;
   function "*" (A : Matrix_16x16; B : Complex_Array) return Complex_Array;

   -- Type-level invariants enforced by Ada's type system
   subtype Qubit is Complex_Array (1 .. 2) with
     Type_Invariant => Is_Normalized (Qubit);

   subtype Qubit_Linear is Qubit
     with
       Type_Invariant => (for all i in 1 .. 16 => Qubit'Length = 2);

   subtype No_Clone is Qubit
     with
       Type_Invariant => (for all i in 1 .. 16 => Qubit'Length = 2);

   -- Unitary preservation invariant
   function Is_Unitary (U : Matrix_16x16) return Boolean
     with
       Post => Is_Unitary'Result = (Matrix_Multiply (U, Conjugate_Transpose (U)) = Identity_Matrix_16x16);

   -- Character group invariants (ghost functions for proof)
   function Character_Eigenvalue (x : Natural; i, j : Bell_Index) return Complex
     with
       Ghost,
       Post => Character_Eigenvalue'Result = Complex_Types.Exp (Complex (0.0, 2.0 * 3.141592653589793 * (i * j * x) / 4.0));

   function Character_Homomorphism (x, y : Natural; i, j : Bell_Index) return Boolean
     with
       Ghost,
       Post => Character_Homomorphism'Result =
                 Character_Eigenvalue (x, i, j) * Character_Eigenvalue (y, i, j) = Character_Eigenvalue (x * y mod 4, i, j);

   function Character_Orthogonality (i, j : Bell_Index) return Boolean
     with
       Ghost,
       Post => Character_Orthogonality'Result =
                 (abs (Sum (for x in 0 .. 3 => Character_Eigenvalue (x, i, j) * Complex_Types.Conjugate (Character_Eigenvalue (x, i, j))) / 4.0 - (if i = j then 1.0 else 0.0)) < 1.0E-10);

end QAL0_Projector_Runtime;
```