---
title: In C++, everything is a copy until it isn't
date: 2026-11-18
description: "Coming to C++ from Java and C#, the biggest surprise wasn't pointers. It was that assigning an object copies it, and the rest of the language is built around controlling exactly when that happens."
---

I came into Practical Experiences of Programming knowing Java, C#, and Python. C++ had always idly interested me, but I had never had a reason to go deep on it. That was, until PEP made me do 5 weeks of it, and I initially expected the hardest thing to understand to be pointers, pointer reassingment, and stuff like that. Turns out, it kinda was? Here, I'll sum it up in one line:
```cpp
Foo b = a;
```
Confused? So was I.

## `=` copies the object

In Java, `b=a` makes `b` point at the same object as `a` - they become linked, and a change in one becomes visible in another.


```java
List<Integer> a = new ArrayList<>(List.of(1, 2, 3));
List<Integer> b = a;
b.add(4);
Arrays.toString(a) // this is "[1, 2, 3, 4]"
```

In C++, objects are values. `b = a` creates a whole *new* object:

```cpp
std::vector<int> a = {1, 2, 3};
std::vector<int> b = a;   // a full copy
b.push_back(4);
// a is still {1, 2, 3}
```

Same for function arguments. Pass a vector with a million elements into a function that takes `std::vector<int> v`, and you've copied a million elements before the function has even begun to do  anything. The fix is to pass `const std::vector<int>&`: a *reference*, meaning "this is just another name for the caller's object", and `const` so the function promises not to change it.

This actually *didn't* hit me during PEP. I was doing a LeetCode question in C++ - [Permutations](https://leetcode.com/problems/permutations), during which I reached for a recursive solution. Then the aforementioned pass-as-value bit me in the ass in terms of both time and storage, and I ended up beating 6.5% on time and 7.7% on storage. If you've done LeetCode, you know those are absolutely not the numbers you're looking for, and after looking at other people's code I realised *why* I had seen `const {variable}&` in so much C++ code.

As part of the C++ PEP coursework, we had to implement a recursive solver for a Sudokulike game - and I spotted there the same problem when passing a whole Board in as a variable to my recursion. But, since that recursion needed to be able to edit the Board, I left it like that. I wasn't fighting against the LeetCode percentiles anymore, so I just left it to work and put my time towards making sure the code was robust rather than fast.

Honestly, the main thing I ended up on was that this: A Java reference is closer to a C++ **pointer** than it is to a C++ reference. A Java variable holds an address and can be pointed somewhere else. A C++ reference is instead bound to a single object for its whole life, and can never be repointed to another . 
or its whole life and can't be re-pointed.

## When the copy is wrong: the rule of three

The default copy copies every member of the class you define it for. That's fine for numbers and vectors, but if your class owns something through a raw pointer, the default copy copies the *pointer*, not the thing it points at:

```cpp
class Buffer {
    int* data;
    std::size_t size;
public:
    explicit Buffer(std::size_t n) : data(new int[n]), size(n) {}
    ~Buffer() { delete[] data; }
};

Buffer a(10);
Buffer b = a;   // copies the pointer, not the array
// when both go out of scope, both destructors delete[] the same array
```

The delete at the end is a double free, which is undefined behaviour. The rule of three says: if your class needs a custom destructor, it (almost!) certainly needs a custom copy constructor and copy assignment operator too, written to copy what the pointer points at.

Java, Python never make you think about this, because the runtime owns everything and an object is never copied unless you ask.

## "Until it isn't": move semantics

Copying everything is safe but slow, so C++11 added a second option: *moving*. A move steals the guts of an object that's about to be thrown away, instead of duplicating them.

```cpp
std::vector<int> big(1'000'000);
std::vector<int> c = std::move(big);   // takes over big's buffer, no copying
// big is still a valid vector, but its contents are unspecified (in practice, empty)
```

`std::move` doesn't move anything by itself. It just marks `big` as "you can steal from this", and the vector's *move constructor* does the stealing. The compiler also does it automatically for temporaries, which is why returning a big vector from a function by value is cheap.

Some types can't be copied at all. Instead, they can only be moved. `std::unique_ptr` is a pointer that owns its object and deletes it when it goes away, so two of them pointing at the same thing would mean a double delete. Thus, the language forbids it:

```cpp
auto p = std::make_unique<Foo>();
auto q = p;              // compile error: unique_ptr can't be copied
auto r = std::move(p);   // fine: r owns the Foo now, and p is null
```

The rule of three grows into the rule of five: destructor, copy constructor, copy assignment, move constructor and move assignment. Or, better, the rule of zero: hold your resources in types like `std::vector` and `std::unique_ptr` that already get all five right, and write none of them yourself.

## The one that really got me: slicing

This combines value semantics with inheritance, and Java has nothing like it:

```cpp
struct Shape {
    virtual double area() const { return 0; }
    virtual ~Shape() = default;
};

struct Circle : Shape {
    double r;
    explicit Circle(double r) : r(r) {}
    double area() const override { return 3.14159 * r * r; }
};

Circle c(2);
Shape s = c;          // copies only the Shape part of c
s.area();             // 0, not 12.57

const Shape& ref = c; // no copy, just another name for c
ref.area();           // 12.57
```

`Shape s = c` makes a brand new `Shape` and copies the `Shape`-shaped part of the circle into it. The radius is gone, and so is the fact that it was ever a circle. Just gone! Completely! Polymorphism works only by keeping a reference or pointer to an object so its original state can still be read - hence why Java uses them. All hail the OOP king.

## What I'd tell myself in week 1

Stop thinking about objects, start thinking about ownership. Stuff is now gonna take a lot longer because you can tell the computer exactly what to do, but the control is worth learning exactly what your random classes exist as in memory. Oh and also ctor means constructor.

I'm about to put all of this to work in [0xb100d](https://github.com/iamzainrizwan/0xb100d), a Redis-compatible server in C++, which is mostly an exercise in never copying anything you don't have to.
